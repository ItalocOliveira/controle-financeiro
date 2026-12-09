import type { PessoalMesDTO, ProjetoMesDTO, ResultadoMesDTO, SocioMesDTO } from "../dto/resultado.dto";
import type { RepassePago, Socio } from "../db/schema";
import { competenciaDe, somarMeses } from "../lib/competencia";
import { aplicarPercentual } from "../lib/dinheiro";
import { REGRAS, reservaSobreLucro } from "../lib/regras";
import type { LancamentoRepository } from "../repositories/lancamento.repository";
import type { ProjetoComParticipantes, ProjetoRepository } from "../repositories/projeto.repository";
import type { RepasseRepository } from "../repositories/repasse.repository";
import type { SocioRepository } from "../repositories/socio.repository";

type Linha = Awaited<ReturnType<LancamentoRepository["daEmpresaNoPeriodo"]>>[number];
const soma = (xs: { totalCentavos: number }[]) => xs.reduce((s, x) => s + x.totalCentavos, 0);

/**
 * Resultado da empresa, mês a mês:
 *   1. cada projeto: recebido − impostos (rateio das despesas percentuais) − custos do projeto = lucro do projeto;
 *      os terceiros recebem o seu % do lucro (repasse); a parte da empresa fica no faturamento da empresa
 *   2. lucro da empresa = recebimentos − repasses − despesas (a reserva não é despesa)
 *   3. reserva = % do lucro (a partir de RESERVA_SOBRE_LUCRO_DESDE) + lançamentos da categoria de reserva
 *   4. resto = lucro − reserva, dividido entre os sócios pela divisão de lucros
 */
export class ResultadoService {
  constructor(
    private readonly lancamentos: LancamentoRepository,
    private readonly projetos: ProjetoRepository,
    private readonly repasses: RepasseRepository,
    private readonly socios: SocioRepository,
  ) {}

  async mes(competencia: string, usuarioId?: string): Promise<ResultadoMesDTO> {
    return (await this.periodo(competencia, competencia, usuarioId))[0];
  }

  async periodo(de: string, ate: string, usuarioId?: string): Promise<ResultadoMesDTO[]> {
    const [linhas, projetos, pagos, socios] = await Promise.all([
      this.lancamentos.daEmpresaNoPeriodo(de, ate),
      this.projetos.listar(),
      this.repasses.pagosNoPeriodo(de, ate),
      this.socios.listar(),
    ]);
    const meses: ResultadoMesDTO[] = [];
    for (let c = de; c <= ate; c = somarMeses(c, 1)) {
      meses.push(
        this.calcular(c, linhas.filter((l) => l.competencia === c), projetos, pagos.filter((p) => p.competencia === c), socios, usuarioId),
      );
    }
    return meses;
  }

  /** visão pessoal do sócio que é o usuário: a parte dele no lucro é a receita do Pessoal */
  async pessoal(competencia: string, usuarioId: string): Promise<PessoalMesDTO> {
    const primeira = (await this.lancamentos.primeiraCompetencia()) ?? competencia;
    const de = primeira < competencia ? primeira : competencia;
    const [resultados, pessoais, socios] = await Promise.all([
      this.periodo(de, competencia, usuarioId),
      this.lancamentos.totaisPorMes(de, competencia, "pessoal"),
      this.socios.listar(),
    ]);
    const socio = socios.find((s) => s.usuarioId === usuarioId) ?? null;
    const atual = competenciaDe();
    let fechado = 0;
    let comPrevisto = 0;
    let doMes = { repasse: 0, operacao: 0, projetos: 0, receitas: 0, despesas: 0, saldo: 0 };
    for (const r of resultados) {
      const s = r.socios.find((x) => x.voce);
      const receitas = pessoais.find((x) => x.competencia === r.competencia && x.tipo === "receita")?.total ?? 0;
      const despesas = pessoais.find((x) => x.competencia === r.competencia && x.tipo === "despesa")?.total ?? 0;
      const repasse = s?.valorCentavos ?? 0;
      const saldo = repasse + receitas - despesas;
      comPrevisto += saldo;
      if (r.competencia < atual) fechado += saldo;
      if (r.competencia === competencia) {
        doMes = { repasse, operacao: s?.operacaoCentavos ?? 0, projetos: s?.projetosCentavos ?? 0, receitas, despesas, saldo };
      }
    }
    return {
      socio: socio ? { nome: socio.nome, percentualBp: socio.percentualBp } : null,
      empresaNome: REGRAS.nomeEmpresa,
      repasseCentavos: doMes.repasse,
      operacaoCentavos: doMes.operacao,
      projetosCentavos: doMes.projetos,
      previsto: competencia >= atual,
      receitasCentavos: doMes.receitas,
      despesasCentavos: doMes.despesas,
      saldoMesCentavos: doMes.saldo,
      acumuladoFechadoCentavos: fechado,
      acumuladoComPrevistoCentavos: comPrevisto,
      desde: primeira,
    };
  }

  /** repasse, receitas, despesas e saldo pessoais mês a mês, dos `meses` meses até a competência */
  async pessoalPorMes(competencia: string, usuarioId: string, meses: number) {
    // não mostra meses antes do primeiro lançamento
    const primeira = (await this.lancamentos.primeiraCompetencia()) ?? competencia;
    const inicio = somarMeses(competencia, -(meses - 1));
    const de = primeira > inicio && primeira <= competencia ? primeira : inicio;
    const [resultados, pessoais] = await Promise.all([
      this.periodo(de, competencia, usuarioId),
      this.lancamentos.totaisPorMes(de, competencia, "pessoal"),
    ]);
    const atual = competenciaDe();
    return resultados.map((r) => {
      const repasse = r.socios.find((x) => x.voce)?.valorCentavos ?? 0;
      const receitas = pessoais.find((x) => x.competencia === r.competencia && x.tipo === "receita")?.total ?? 0;
      const despesas = pessoais.find((x) => x.competencia === r.competencia && x.tipo === "despesa")?.total ?? 0;
      return { competencia: r.competencia, repasse, receitas, despesas, saldo: repasse + receitas - despesas, previsto: r.competencia >= atual };
    });
  }

  private calcular(
    competencia: string,
    linhas: Linha[],
    projetos: ProjetoComParticipantes[],
    pagos: RepassePago[],
    socios: Socio[],
    usuarioId?: string,
  ): ResultadoMesDTO {
    const receitas = linhas.filter((l) => l.tipo === "receita");
    const despesas = linhas.filter((l) => l.tipo === "despesa" && !l.ehReserva);
    const recebimentos = soma(receitas);
    const totalDespesas = soma(despesas);
    const reservaLancada = soma(linhas.filter((l) => l.tipo === "despesa" && l.ehReserva));
    // impostos sobre recebimentos (despesas percentuais da empresa), rateados entre os projetos pelo que cada um recebeu
    const impostos = soma(despesas.filter((l) => l.percentual && !l.projetoId));

    const projetosMes: ProjetoMesDTO[] = [];
    for (const p of projetos) {
      const recebido = soma(receitas.filter((l) => l.projetoId === p.id));
      const custos = soma(despesas.filter((l) => l.projetoId === p.id));
      if (!recebido && !custos) continue;
      const impostosProjeto = recebimentos ? Math.round((impostos * recebido) / recebimentos) : 0;
      const lucro = recebido - custos - impostosProjeto;
      const base = Math.max(lucro, 0);
      const terceiros = p.participantes.filter((x) => x.tipo === "terceiro").map((x) => ({ x, valor: aplicarPercentual(base, x.percentualBp) }));
      const repasse = terceiros.reduce((s, t) => s + t.valor, 0);
      const parteEmpresa = lucro - repasse; // prejuízo do projeto fica com a empresa
      projetosMes.push({
        projeto: { id: p.id, nome: p.nome, cor: p.cor, icone: p.icone },
        recebidoCentavos: recebido,
        impostosCentavos: impostosProjeto,
        custosCentavos: custos,
        lucroCentavos: lucro,
        parteEmpresaCentavos: parteEmpresa,
        repasseCentavos: repasse,
        participantes: p.participantes.map((x) => {
          const pago = pagos.find((g) => g.participanteId === x.id);
          return {
            id: x.id,
            nome: x.tipo === "empresa" ? REGRAS.nomeEmpresa : x.nome,
            tipo: x.tipo,
            percentualBp: x.percentualBp,
            valorCentavos: x.tipo === "empresa" ? parteEmpresa : terceiros.find((t) => t.x.id === x.id)!.valor,
            pagoEm: pago?.pagoEm ?? null,
            valorPagoCentavos: pago?.valorCentavos ?? null,
          };
        }),
      });
    }

    const repasses = projetosMes.reduce((s, p) => s + p.repasseCentavos, 0);
    const lucro = recebimentos - repasses - totalDespesas;
    const sobreLucro = reservaSobreLucro(competencia);
    const reserva = (sobreLucro ? aplicarPercentual(Math.max(lucro, 0), REGRAS.reservaBp) : 0) + reservaLancada;
    const resto = lucro - reserva;
    const operacao = lucro - projetosMes.reduce((s, p) => s + p.parteEmpresaCentavos, 0);

    const sociosMes: SocioMesDTO[] = socios.map((s) => {
      const valor = aplicarPercentual(Math.max(resto, 0), s.percentualBp);
      const porProjeto = projetosMes.map((p) => ({
        projetoId: p.projeto.id,
        valorCentavos: lucro > 0 ? Math.round((valor * p.parteEmpresaCentavos) / lucro) : 0,
      }));
      const deProjetos = porProjeto.reduce((t, x) => t + x.valorCentavos, 0);
      return {
        id: s.id,
        nome: s.nome,
        percentualBp: s.percentualBp,
        valorCentavos: valor,
        operacaoCentavos: valor - deProjetos,
        projetosCentavos: deProjetos,
        porProjeto,
        voce: !!usuarioId && s.usuarioId === usuarioId,
      };
    });

    return {
      competencia,
      empresaNome: REGRAS.nomeEmpresa,
      recebimentosCentavos: recebimentos,
      aReceberCentavos: soma(receitas.filter((l) => l.status === "pendente")),
      repassesCentavos: repasses,
      receitaEmpresaCentavos: recebimentos - repasses,
      despesasCentavos: totalDespesas,
      impostosCentavos: impostos,
      lucroCentavos: lucro,
      operacaoCentavos: operacao,
      reservaCentavos: reserva,
      reservaRegra: sobreLucro ? "lucro" : "lancamentos",
      reservaPercentualBp: REGRAS.reservaBp,
      restoCentavos: resto,
      projetos: projetosMes,
      socios: sociosMes,
    };
  }
}
