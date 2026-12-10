import { toCartaoDTO, type AtualizarCartaoDTO, type CartaoDTO, type CriarCartaoDTO } from "../dto/cartao.dto";
import { ConflictError, NotFoundError } from "../lib/errors";
import type { CartaoRepository } from "../repositories/cartao.repository";

export class CartaoService {
  constructor(private readonly cartoes: CartaoRepository) {}

  async listar(): Promise<CartaoDTO[]> {
    return (await this.cartoes.listar()).map(toCartaoDTO);
  }

  async criar(dto: CriarCartaoDTO): Promise<CartaoDTO> {
    try {
      return toCartaoDTO(await this.cartoes.criar(dto));
    } catch (e) {
      throw this.traduzir(e);
    }
  }

  async atualizar(id: string, dto: AtualizarCartaoDTO): Promise<CartaoDTO> {
    if (!(await this.cartoes.buscarPorId(id))) throw new NotFoundError("Cartão");
    try {
      return toCartaoDTO((await this.cartoes.atualizar(id, dto))!);
    } catch (e) {
      throw this.traduzir(e);
    }
  }

  /** os lançamentos e recorrências do cartão continuam, só perdem o vínculo (FK set null) */
  async excluir(id: string) {
    if (!(await this.cartoes.buscarPorId(id))) throw new NotFoundError("Cartão");
    await this.cartoes.excluir(id);
  }

  private traduzir(e: unknown) {
    const msg = String((e as { cause?: { message?: string } })?.cause?.message ?? e);
    return msg.includes("cartoes_nome_uq") || msg.includes("duplicate") ? new ConflictError("Já existe um cartão com esse nome.") : e;
  }
}
