import { toLancamentoDTO, type AtualizarLancamentoDTO, type CriarLancamentoDTO, type LancamentoDTO } from "../dto/lancamento.dto";
import type { Escopo } from "../dto/comum.dto";
import { NotFoundError } from "../lib/errors";
import { competenciaDaCompra, hojeISO } from "../lib/competencia";
import type { CartaoRepository } from "../repositories/cartao.repository";
import type { CategoriaRepository } from "../repositories/categoria.repository";
import type { LancamentoRepository } from "../repositories/lancamento.repository";
import type { ProjetoRepository } from "../repositories/projeto.repository";
import type { RecorrenciaExcecaoRepository, RecorrenciaRepository } from "../repositories/recorrencia.repository";
import type { RecorrenciaService } from "./recorrencia.service";

const total = (qtd: number, unit: number) => Math.round(qtd * unit);

export class LancamentoService {
  constructor(
    private readonly lancamentos: LancamentoRepository,
    private readonly categorias: CategoriaRepository,
    private readonly recorrencias: RecorrenciaRepository,
    private readonly excecoes: RecorrenciaExcecaoRepository,
    private readonly recorrenciaService: RecorrenciaService,
    private readonly projetos: ProjetoRepository,
    private readonly cartoes: CartaoRepository,
  ) {}

  /** lista do mês, já agrupada por categoria (ver LancamentoRepository.listarDoMes) */
  async listarDoMes(competencia: string, escopo: Escopo): Promise<LancamentoDTO[]> {
    await this.recorrenciaService.gerarAte(competencia);
    return (await this.lancamentos.listarDoMes(competencia, escopo)).map((r) => toLancamentoDTO(r.lancamento, r.categoria));
  }

  async criar(dto: CriarLancamentoDTO): Promise<LancamentoDTO> {
    if (dto.categoriaId && !(await this.categorias.buscarPorId(dto.categoriaId))) throw new NotFoundError("Categoria");
    await this.validarProjeto(dto.projetoId);
    const cartao = await this.buscarCartao(dto.cartaoId);
    const competencia = dto.competencia ?? competenciaDaCompra(dto.data, cartao?.diaFechamento);
    const parcelado = dto.repeticao === "parcelado" && !!dto.parcelas;
    // a última parcela não gera recorrência: não sobra nada para repetir
    const repete = dto.repeticao === "mensal" || (parcelado && dto.parcelaAtual < dto.parcelas!);
    let recorrenciaId: string | null = null;
    if (repete) {
      const r = await this.recorrencias.criar({
        tipo: dto.tipo,
        escopo: dto.escopo,
        categoriaId: dto.categoriaId ?? null,
        clienteId: dto.clienteId ?? null,
        projetoId: dto.escopo === "empresa" ? dto.projetoId ?? null : null,
        cartaoId: cartao?.id ?? null,
        descricao: dto.descricao,
        modo: "fixo",
        valorCentavos: total(dto.quantidade, dto.valorUnitCentavos),
        dia: Number(dto.data.slice(8, 10)),
        inicio: competencia,
        ...(parcelado ? { parcelas: dto.parcelas, parcelaInicial: dto.parcelaAtual } : {}),
      });
      recorrenciaId = r.id;
    }
    const l = await this.lancamentos.criar({
      tipo: dto.tipo,
      escopo: dto.escopo,
      competencia,
      data: dto.data,
      categoriaId: dto.categoriaId ?? null,
      clienteId: dto.clienteId ?? null,
      projetoId: dto.escopo === "empresa" ? dto.projetoId ?? null : null,
      cartaoId: cartao?.id ?? null,
      descricao: parcelado ? `${dto.descricao} (${dto.parcelaAtual}/${dto.parcelas})` : dto.descricao,
      quantidade: dto.quantidade,
      valorUnitCentavos: dto.valorUnitCentavos,
      totalCentavos: total(dto.quantidade, dto.valorUnitCentavos),
      recorrenciaId,
      status: dto.status ?? "pago",
      pagoEm: (dto.status ?? "pago") === "pago" && dto.tipo === "receita" ? dto.data : null,
    });
    return this.porId(l.id);
  }

  async atualizar(id: string, dto: AtualizarLancamentoDTO): Promise<LancamentoDTO> {
    const atual = await this.lancamentos.buscarPorId(id);
    if (!atual) throw new NotFoundError("Lançamento");
    await this.validarProjeto(dto.projetoId);
    await this.buscarCartao(dto.cartaoId);
    if (atual.escopo === "pessoal") dto = { ...dto, projetoId: undefined };
    const quantidade = dto.quantidade ?? Number(atual.quantidade);
    const valorUnit = dto.valorUnitCentavos ?? atual.valorUnitCentavos;
    await this.lancamentos.atualizar(id, {
      ...dto,
      // editar só a data não move o lançamento de mês: a competência muda apenas quando é informada
      competencia: dto.competencia,
      quantidade,
      valorUnitCentavos: valorUnit,
      totalCentavos: total(quantidade, valorUnit),
      editadoManualmente: atual.recorrenciaId ? true : undefined,
      // marcar como pago grava o dia; voltar para pendente apaga
      ...(dto.status && dto.status !== atual.status ? { pagoEm: dto.status === "pago" ? hojeISO() : null } : {}),
    });
    return this.porId(id);
  }

  async excluir(id: string) {
    const atual = await this.lancamentos.buscarPorId(id);
    if (!atual) throw new NotFoundError("Lançamento");
    // sem isso a recorrência geraria o lançamento de novo no próximo acesso ao mês
    if (atual.recorrenciaId) await this.excecoes.registrar(atual.recorrenciaId, atual.competencia);
    await this.lancamentos.excluir(id);
  }

  private async buscarCartao(cartaoId?: string | null) {
    if (!cartaoId) return undefined;
    const c = await this.cartoes.buscarPorId(cartaoId);
    if (!c) throw new NotFoundError("Cartão");
    return c;
  }

  private async validarProjeto(projetoId?: string | null) {
    if (projetoId && !(await this.projetos.buscarPorId(projetoId))) throw new NotFoundError("Projeto");
  }

  private async porId(id: string) {
    const l = await this.lancamentos.buscarPorId(id);
    if (!l) throw new NotFoundError("Lançamento");
    const c = l.categoriaId ? await this.categorias.buscarPorId(l.categoriaId) : undefined;
    return toLancamentoDTO(l, c ? { id: c.id, nome: c.nome, cor: c.cor, icone: c.icone, ordem: c.ordem } : null);
  }
}
