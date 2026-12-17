import { toLancamentoDTO } from "../dto/lancamento.dto";
import type { Escopo } from "../dto/comum.dto";
import type { ResumoAnoDTO, ResumoMesDTO } from "../dto/dashboard.dto";
import { dataVencimento, hojeISO, mesesDoAno } from "../lib/competencia";
import { resumirPagamentos, type FaturaDoMes } from "../lib/pagamentos";
import type { CartaoRepository } from "../repositories/cartao.repository";
import type { CategoriaRepository } from "../repositories/categoria.repository";
import type { LancamentoRepository } from "../repositories/lancamento.repository";
import type { SocioRepository } from "../repositories/socio.repository";
import type { RecorrenciaService } from "./recorrencia.service";
import type { ResultadoService } from "./resultado.service";
import type { ReservaService } from "./reserva.service";

export class DashboardService {
  constructor(
    private readonly lancamentos: LancamentoRepository,
    private readonly categorias: CategoriaRepository,
    private readonly socios: SocioRepository,
    private readonly recorrenciaService: RecorrenciaService,
    private readonly reservaService: ReservaService,
    private readonly resultadoService: ResultadoService,
    private readonly cartoes: CartaoRepository,
  ) {}

  async mes(competencia: string, escopo: Escopo, usuarioId?: string, hoje = hojeISO()): Promise<ResumoMesDTO> {
    await this.recorrenciaService.gerarAte(competencia);
    // a reserva não é despesa: os lançamentos da categoria de reserva ficam fora dos totais e da distribuição
    const [reservaCat, doMes, recebidosDoMes, recebimentos, resultado, pessoal, totais, ultimosDoMes, reserva, cartoes] = await Promise.all([
      this.categorias.buscarReserva(),
      this.lancamentos.listarDoMes(competencia, escopo, "despesa"),
      this.lancamentos.listarDoMes(competencia, escopo, "receita"),
      this.lancamentos.somaPorTipo(competencia, escopo, "receita"),
      escopo === "empresa" ? this.resultadoService.mes(competencia, usuarioId) : null,
      escopo === "pessoal" && usuarioId ? this.resultadoService.pessoal(competencia, usuarioId) : null,
      this.lancamentos.totaisPorCategoria(competencia, escopo),
      this.lancamentos.ultimosDoMes(competencia, escopo, 7),
      escopo === "empresa" ? this.reservaService.resumo(competencia) : null,
      this.cartoes.listar(),
    ]);
    const reservaId = reservaCat?.id;
    const lista = doMes.filter((r) => r.categoria?.id !== reservaId);
    const despesas = lista.reduce((s, r) => s + r.lancamento.totalCentavos, 0);
    const porCategoria = totais
      .filter((t) => t.total > 0 && t.categoria.id !== reservaId)
      .sort((a, b) => b.total - a.total)
      .map((t) => ({
        categoria: { id: t.categoria.id, nome: t.categoria.nome, cor: t.categoria.cor, icone: t.categoria.icone },
        totalCentavos: t.total,
        percentualBp: despesas ? Math.round((t.total / despesas) * 10_000) : 0,
      }));
    const ultimos = ultimosDoMes
      .filter((r) => r.categoria?.id !== reservaId)
      .slice(0, 6)
      .map((r) => toLancamentoDTO(r.lancamento, r.categoria));
    const contas = [...lista, ...recebidosDoMes]
      .map((r) => toLancamentoDTO(r.lancamento, r.categoria))
      .sort((a, b) => a.data.localeCompare(b.data) || a.descricao.localeCompare(b.descricao));
    const faturas = new Map<string, FaturaDoMes>(cartoes.map((c) => [c.id, { nome: c.nome, vencimento: dataVencimento(competencia, c.diaFechamento, c.diaVencimento) }]));
    const pagamentos = resumirPagamentos(contas.filter((c) => c.tipo === "despesa"), hoje, faturas);
    const socios = (resultado?.socios ?? []).map((s) => ({ nome: s.nome, percentualBp: s.percentualBp, valorCentavos: s.valorCentavos }));
    return {
      competencia,
      escopo,
      despesasCentavos: despesas,
      recebimentosCentavos: recebimentos,
      restoCentavos: resultado ? resultado.restoCentavos : recebimentos - despesas,
      recorrentesCentavos: lista.filter((r) => r.lancamento.recorrenciaId).reduce((s, r) => s + r.lancamento.totalCentavos, 0),
      quantidadeLancamentos: lista.length,
      porCategoria,
      ultimos,
      contas,
      pagamentos,
      socios,
      reserva,
      resultado,
      pessoal,
    };
  }

  async ano(ano: number, escopo: Escopo): Promise<ResumoAnoDTO> {
    const meses = mesesDoAno(ano);
    const [de, ate] = [meses[0], meses[11]];
    const [porMes, porCatMes, todasCats, reservaCat] = await Promise.all([
      this.lancamentos.totaisPorMes(de, ate, escopo),
      this.lancamentos.totaisPorCategoriaEMes(de, ate, escopo),
      this.categorias.listar({ escopo }),
      this.categorias.buscarReserva(),
    ]);
    const cats = todasCats.filter((c) => !c.ehReserva);
    const reservaId = reservaCat?.id;
    const reservaNoMes = (c: string) => porCatMes.find((x) => x.categoriaId === reservaId && x.competencia === c)?.total ?? 0;

    const mesesDTO = meses.map((c) => ({
      competencia: c,
      despesasCentavos: (porMes.find((x) => x.competencia === c && x.tipo === "despesa")?.total ?? 0) - (escopo === "empresa" ? reservaNoMes(c) : 0),
      recebimentosCentavos: porMes.find((x) => x.competencia === c && x.tipo === "receita")?.total ?? 0,
    }));
    const porCategoria = cats
      .map((c) => {
        const valores = meses.map((m) => porCatMes.find((x) => x.categoriaId === c.id && x.competencia === m)?.total ?? 0);
        return {
          categoria: { id: c.id, nome: c.nome, cor: c.cor, icone: c.icone },
          meses: valores,
          totalCentavos: valores.reduce((s, v) => s + v, 0),
        };
      })
      .filter((c) => c.totalCentavos > 0);

    return {
      ano,
      escopo,
      meses: mesesDTO,
      porCategoria,
      totalDespesasCentavos: mesesDTO.reduce((s, m) => s + m.despesasCentavos, 0),
      totalRecebimentosCentavos: mesesDTO.reduce((s, m) => s + m.recebimentosCentavos, 0),
    };
  }
}
