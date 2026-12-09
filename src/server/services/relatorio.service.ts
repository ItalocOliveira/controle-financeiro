import type { Escopo } from "../dto/comum.dto";
import type { RelatorioMesDTO } from "../dto/relatorio.dto";
import { competenciaDe } from "../lib/competencia";
import { REGRAS } from "../lib/regras";
import type { CategoriaRepository } from "../repositories/categoria.repository";
import type { ClienteRepository } from "../repositories/cliente.repository";
import type { ProjetoRepository } from "../repositories/projeto.repository";
import type { DashboardService } from "./dashboard.service";
import type { LancamentoService } from "./lancamento.service";
import type { ResultadoService } from "./resultado.service";

/** Junta os dados do relatório mensal em PDF (pessoal ou empresa). */
export class RelatorioService {
  constructor(
    private readonly dashboard: DashboardService,
    private readonly lancamentos: LancamentoService,
    private readonly resultado: ResultadoService,
    private readonly categorias: CategoriaRepository,
    private readonly clientes: ClienteRepository,
    private readonly projetos: ProjetoRepository,
  ) {}

  async mes(competencia: string, escopo: Escopo, usuario: { id: string; nome: string }, detalhe: boolean): Promise<RelatorioMesDTO> {
    // em sequência: o dashboard gera as recorrências pendentes antes das demais leituras
    const empresa = escopo === "empresa" ? await this.dashboard.mes(competencia, "empresa", usuario.id) : null;
    const pessoal = await this.dashboard.mes(competencia, "pessoal", usuario.id);
    const resultado = empresa?.resultado ?? (await this.resultado.mes(competencia, usuario.id));
    const reservaId = (await this.categorias.buscarReserva())?.id;
    const [lancEmpresa, lancPessoais, ultimosMeses, clientes, projetos] = await Promise.all([
      escopo === "empresa" ? this.lancamentos.listarDoMes(competencia, "empresa") : Promise.resolve([]),
      this.lancamentos.listarDoMes(competencia, "pessoal"),
      pessoal.pessoal?.socio ? this.resultado.pessoalPorMes(competencia, usuario.id, 6) : Promise.resolve([]),
      this.clientes.listar(),
      this.projetos.listar(),
    ]);
    const r = empresa?.reserva;
    return {
      competencia,
      escopo,
      empresaNome: REGRAS.nomeEmpresa,
      usuarioNome: pessoal.pessoal?.socio?.nome ?? usuario.nome,
      geradoEm: new Date().toISOString(),
      previsto: competencia >= competenciaDe(),
      detalhe,
      empresa,
      resultado,
      pessoal,
      lancamentosEmpresa: lancEmpresa.filter((l) => !reservaId || l.categoria?.id !== reservaId),
      lancamentosPessoais: lancPessoais,
      ultimosMeses,
      reservaInicioCentavos: r ? r.saldoCentavos - r.entradasMesCentavos + r.saidasMesCentavos : 0,
      clientes: Object.fromEntries(clientes.map((c) => [c.id, c.nome])),
      projetos: Object.fromEntries(projetos.map((p) => [p.id, p.nome])),
    };
  }
}
