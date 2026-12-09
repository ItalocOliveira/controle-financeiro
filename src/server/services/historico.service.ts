import type { EntradaHistoricoDTO, HistoricoDTO, PessoaHistoricoDTO } from "../dto/resultado.dto";
import { competenciaDe, somarMeses } from "../lib/competencia";
import { formatarBRL as brl } from "../lib/dinheiro";
import { REGRAS } from "../lib/regras";
import type { LancamentoRepository } from "../repositories/lancamento.repository";
import type { ProjetoRepository } from "../repositories/projeto.repository";
import type { SocioRepository } from "../repositories/socio.repository";
import type { RecorrenciaService } from "./recorrencia.service";
import type { ResultadoService } from "./resultado.service";

const pct = (bp: number) => `${(bp / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
const COR_OPERACAO = "#7c9cff";

/** De onde vem o dinheiro de cada pessoa: sócios (operação própria + cada projeto) e terceiros (repasses). */
export class HistoricoService {
  constructor(
    private readonly resultado: ResultadoService,
    private readonly lancamentos: LancamentoRepository,
    private readonly projetos: ProjetoRepository,
    private readonly socios: SocioRepository,
    private readonly recorrenciaService: RecorrenciaService,
  ) {}

  async pessoas(usuarioId?: string): Promise<PessoaHistoricoDTO[]> {
    const [socios, projetos] = await Promise.all([this.socios.listar(), this.projetos.listar()]);
    const terceiros = [...new Set(projetos.flatMap((p) => p.participantes.filter((x) => x.tipo === "terceiro").map((x) => x.nome)))];
    return [
      ...socios
        .map((s) => ({ chave: `socio:${s.id}`, nome: s.nome, tipo: "socio" as const, voce: !!usuarioId && s.usuarioId === usuarioId }))
        .sort((a, b) => Number(b.voce) - Number(a.voce)),
      ...terceiros.sort().map((n) => ({ chave: `terceiro:${n}`, nome: n, tipo: "terceiro" as const, voce: false })),
    ];
  }

  async historico(chave: string | undefined, usuarioId?: string): Promise<HistoricoDTO> {
    const atual = competenciaDe();
    const [pessoas] = await Promise.all([this.pessoas(usuarioId), this.recorrenciaService.gerarAte(atual)]);
    const pessoa = pessoas.find((p) => p.chave === chave) ?? pessoas[0] ?? null;
    const primeira = (await this.lancamentos.primeiraCompetencia()) ?? atual;
    const de = primeira < atual ? primeira : atual;
    const meses: string[] = [];
    for (let c = de; c <= atual; c = somarMeses(c, 1)) meses.push(c);
    if (!pessoa) return { pessoas, pessoa, meses, entradas: [] };

    const resultados = await this.resultado.periodo(de, atual, usuarioId);
    const entradas: EntradaHistoricoDTO[] = [];
    const operacao = { id: "operacao", nome: `${REGRAS.nomeEmpresa} · operação própria`, cor: COR_OPERACAO };

    for (const r of resultados) {
      const fator = r.lucroCentavos > 0 ? r.restoCentavos / r.lucroCentavos : 0;
      if (pessoa.tipo === "socio") {
        const s = r.socios.find((x) => `socio:${x.id}` === pessoa.chave);
        if (!s) continue;
        if (s.operacaoCentavos) {
          entradas.push({
            competencia: r.competencia,
            origem: operacao,
            valorCentavos: s.operacaoCentavos,
            regra: `${pct(s.percentualBp)} do resto da operação própria (${brl(Math.round(r.operacaoCentavos * fator))}, já sem a reserva)`,
            pendente: false,
          });
        }
        for (const pp of s.porProjeto.filter((x) => x.valorCentavos)) {
          const p = r.projetos.find((x) => x.projeto.id === pp.projetoId)!;
          const bpEmpresa = p.participantes.find((x) => x.tipo === "empresa")?.percentualBp ?? 0;
          entradas.push({
            competencia: r.competencia,
            origem: { id: p.projeto.id, nome: p.projeto.nome, cor: p.projeto.cor },
            valorCentavos: pp.valorCentavos,
            regra: `${pct(s.percentualBp)} da parte da ${REGRAS.nomeEmpresa} (${brl(p.parteEmpresaCentavos)}: ${pct(bpEmpresa)} do lucro de ${brl(p.lucroCentavos)}), já sem a reserva`,
            pendente: false,
          });
        }
      } else {
        for (const p of r.projetos) {
          for (const x of p.participantes.filter((y) => y.tipo === "terceiro" && `terceiro:${y.nome}` === pessoa.chave && y.valorCentavos > 0)) {
            entradas.push({
              competencia: r.competencia,
              origem: { id: p.projeto.id, nome: p.projeto.nome, cor: p.projeto.cor },
              valorCentavos: x.valorPagoCentavos ?? x.valorCentavos,
              regra: `${pct(x.percentualBp)} do lucro do projeto (${brl(p.lucroCentavos)})`,
              pendente: !x.pagoEm,
            });
          }
        }
      }
    }
    return { pessoas, pessoa, meses, entradas };
  }
}
