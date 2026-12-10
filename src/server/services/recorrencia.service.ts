import type { NovaRecorrencia, Recorrencia } from "../db/schema";
import {
  toRecorrenciaDTO,
  type AtualizarRecorrenciaDTO,
  type CriarRecorrenciaDTO,
  type RecorrenciaDTO,
} from "../dto/recorrencia.dto";
import { dataNaCompetencia, diferencaMeses, somarMeses } from "../lib/competencia";
import { aplicarPercentual } from "../lib/dinheiro";
import { NotFoundError } from "../lib/errors";
import { reservaSobreLucro } from "../lib/regras";
import type { CategoriaRepository } from "../repositories/categoria.repository";
import type { ClienteRepository } from "../repositories/cliente.repository";
import type { LancamentoRepository } from "../repositories/lancamento.repository";
import type { RecorrenciaExcecaoRepository, RecorrenciaRepository } from "../repositories/recorrencia.repository";

/** competência da última parcela de uma recorrência parcelada */
function ultimaCompetencia(r: Recorrencia) {
  return somarMeses(r.inicio, (r.parcelas ?? 1) - r.parcelaInicial);
}

export class RecorrenciaService {
  constructor(
    private readonly recorrencias: RecorrenciaRepository,
    private readonly excecoes: RecorrenciaExcecaoRepository,
    private readonly lancamentos: LancamentoRepository,
    private readonly clientes: ClienteRepository,
    private readonly categorias: CategoriaRepository,
  ) {}

  async listar(filtro: { tipo?: "despesa" | "receita"; escopo?: "pessoal" | "empresa" }): Promise<RecorrenciaDTO[]> {
    return (await this.recorrencias.listar(filtro)).map((r) => toRecorrenciaDTO(r.recorrencia, r.categoria, r.cliente));
  }

  async criar(dto: CriarRecorrenciaDTO): Promise<RecorrenciaDTO> {
    // recebimento de cliente sem projeto informado herda o projeto do cliente
    if (dto.tipo === "receita" && dto.clienteId && dto.projetoId === undefined) {
      dto = { ...dto, projetoId: (await this.clientes.buscarPorId(dto.clienteId))?.projetoId ?? null };
    }
    const { parcelaInicial, ...resto } = dto;
    const r = await this.recorrencias.criar(this.normalizar({ ...resto, ...(parcelaInicial ? { parcelaInicial } : {}) }));
    return this.buscar(r.id);
  }

  async atualizar(id: string, dto: AtualizarRecorrenciaDTO): Promise<RecorrenciaDTO> {
    if (!(await this.recorrencias.buscarPorId(id))) throw new NotFoundError("Recorrência");
    const { parcelaInicial, ...resto } = dto;
    await this.recorrencias.atualizar(id, this.normalizar({ ...resto, ...(parcelaInicial ? { parcelaInicial } : {}) }));
    return this.buscar(id);
  }

  async excluir(id: string) {
    if (!(await this.recorrencias.buscarPorId(id))) throw new NotFoundError("Recorrência");
    // lançamentos já gerados permanecem (recorrencia_id vira null)
    await this.recorrencias.excluir(id);
  }

  private async buscar(id: string) {
    const r = (await this.recorrencias.listar()).find((x) => x.recorrencia.id === id);
    if (!r) throw new NotFoundError("Recorrência");
    return toRecorrenciaDTO(r.recorrencia, r.categoria, r.cliente);
  }

  private normalizar<T extends Partial<NovaRecorrencia>>(dto: T): T {
    const d = { ...dto };
    if (d.tipo === "receita") d.categoriaId ??= null;
    if (d.tipo === "despesa") d.clienteId = null;
    if (d.modo === "fixo") d.percentualBp = null;
    // sem total de parcelas não há parcela inicial
    if (d.parcelas === null) d.parcelaInicial = 1;
    return d;
  }

  /**
   * Gera os lançamentos da competência a partir das recorrências vigentes, sem duplicar
   * (índice único recorrência + competência). Ordem: recebimentos primeiro, porque as despesas
   * em percentual usam o total recebido no mês como base. Lançamentos percentuais não editados
   * à mão são recalculados a cada passada.
   */
  async gerarCompetencia(competencia: string) {
    // com a reserva sobre o lucro, recorrências da categoria de reserva deixam de gerar lançamentos
    const [reserva, todas, excecoes, clientes] = await Promise.all([
      reservaSobreLucro(competencia) ? this.categorias.buscarReserva() : undefined,
      this.recorrencias.vigentes(competencia),
      this.excecoes.daCompetencia(competencia),
      this.clientes.listar(),
    ]);
    const reservaId = reserva?.id;
    const vigentes = todas.filter((r) => this.dentroDasParcelas(r, competencia) && !(reservaId && r.categoriaId === reservaId));
    const clientesAtivos = new Set(clientes.filter((c) => c.ativo).map((c) => c.id));

    const receitas = await Promise.all(
      vigentes
        .filter((x) => x.tipo === "receita" && !excecoes.has(x.id) && !(x.clienteId && !clientesAtivos.has(x.clienteId)))
        .map((r) => this.lancamentos.criarSeNaoExistir(this.lancamentoDe(r, competencia, r.valorCentavos, "pendente"))),
    );

    // as despesas percentuais usam o total recebido, por isso vêm depois dos recebimentos
    const [recebidoEmpresa, recebidoPessoal, geradosLista] = await Promise.all([
      this.lancamentos.somaPorTipo(competencia, "empresa", "receita"),
      this.lancamentos.somaPorTipo(competencia, "pessoal", "receita"),
      this.lancamentos.gerados(competencia),
    ]);
    const recebidoPorEscopo = { empresa: recebidoEmpresa, pessoal: recebidoPessoal };
    const gerados = new Map(geradosLista.map((l) => [l.recorrenciaId, l]));

    const despesas = await Promise.all(
      vigentes
        .filter((x) => x.tipo === "despesa" && !excecoes.has(x.id))
        .map(async (r) => {
          const valor = r.modo === "percentual" ? aplicarPercentual(recebidoPorEscopo[r.escopo], r.percentualBp ?? 0) : r.valorCentavos;
          const existente = gerados.get(r.id);
          if (!existente) return !!(await this.lancamentos.criarSeNaoExistir(this.lancamentoDe(r, competencia, valor, "pago")));
          if (r.modo === "percentual" && !existente.editadoManualmente && existente.totalCentavos !== valor) {
            await this.lancamentos.atualizar(existente.id, { valorUnitCentavos: valor, totalCentavos: valor, quantidade: 1 });
          }
          return false;
        }),
    );
    const criados = [...receitas, ...despesas].filter(Boolean).length;
    return { competencia, criados };
  }

  /**
   * Gera todas as competências desde o início da recorrência mais antiga até a informada
   * (limitado a 36 meses). Garante que saldos acumulados (reserva) e atrasos não dependam
   * de o mês ter sido aberto antes.
   */
  async gerarAte(competencia: string) {
    // inclui as já encerradas: abrir um mês depois do fim da recorrência ainda tem de gerar os meses dela
    const vigentes = await this.recorrencias.ativasAte(competencia);
    if (!vigentes.length) return;
    const inicio = vigentes.reduce((m, r) => (r.inicio < m ? r.inicio : m), competencia);
    const desde = diferencaMeses(inicio, competencia) > 36 ? somarMeses(competencia, -36) : inicio;
    // cada competência só mexe nos próprios lançamentos, então os meses podem ser gerados em paralelo
    const meses: string[] = [];
    for (let c = desde; c <= competencia; c = somarMeses(c, 1)) meses.push(c);
    await Promise.all(meses.map((c) => this.gerarCompetencia(c)));
    await this.excluirConcluidas(vigentes, competencia);
  }

  /**
   * Recorrência parcelada cuja última parcela já ficou para trás é excluída: o lançamento de cada parcela
   * continua (recorrencia_id vira null). Só passa daqui depois de gerar todos os meses até a competência,
   * então a última parcela já existe quando a regra some.
   */
  private async excluirConcluidas(vigentes: Recorrencia[], competencia: string) {
    const concluidas = vigentes.filter((r) => r.parcelas && ultimaCompetencia(r) < competencia);
    await Promise.all(concluidas.map((r) => this.recorrencias.excluir(r.id)));
  }

  private dentroDasParcelas(r: Recorrencia, competencia: string) {
    return !r.parcelas || diferencaMeses(r.inicio, competencia) < r.parcelas - r.parcelaInicial + 1;
  }

  private lancamentoDe(r: Recorrencia, competencia: string, valor: number, status: "pago" | "pendente") {
    const parcela = r.parcelas ? ` (${r.parcelaInicial + diferencaMeses(r.inicio, competencia)}/${r.parcelas})` : "";
    return {
      tipo: r.tipo,
      escopo: r.escopo,
      competencia,
      data: dataNaCompetencia(competencia, r.dia),
      categoriaId: r.categoriaId,
      clienteId: r.clienteId,
      projetoId: r.projetoId,
      cartaoId: r.cartaoId,
      descricao: r.descricao + parcela,
      quantidade: 1,
      valorUnitCentavos: valor,
      totalCentavos: valor,
      recorrenciaId: r.id,
      status,
    } as const;
  }
}
