import { toCategoriaDTO, type AtualizarCategoriaDTO, type CategoriaDTO, type CriarCategoriaDTO } from "../dto/categoria.dto";
import type { Escopo } from "../dto/comum.dto";
import { ConflictError, NotFoundError } from "../lib/errors";
import type { CategoriaRepository } from "../repositories/categoria.repository";
import type { LancamentoRepository } from "../repositories/lancamento.repository";

export class CategoriaService {
  constructor(
    private readonly categorias: CategoriaRepository,
    private readonly lancamentos: LancamentoRepository,
  ) {}

  async listar(escopo?: Escopo): Promise<CategoriaDTO[]> {
    return (await this.categorias.listar({ escopo })).map(toCategoriaDTO);
  }

  async criar(dto: CriarCategoriaDTO): Promise<CategoriaDTO> {
    if (dto.ehReserva) await this.categorias.limparReserva(dto.escopo);
    const ordem = await this.categorias.proximaOrdem(dto.escopo);
    try {
      return toCategoriaDTO(await this.categorias.criar({ ...dto, cor: dto.cor.toLowerCase(), ordem }));
    } catch (e) {
      throw this.traduzir(e);
    }
  }

  async atualizar(id: string, dto: AtualizarCategoriaDTO): Promise<CategoriaDTO> {
    const atual = await this.categorias.buscarPorId(id);
    if (!atual) throw new NotFoundError("Categoria");
    if (dto.ehReserva) await this.categorias.limparReserva(dto.escopo ?? atual.escopo);
    try {
      const c = await this.categorias.atualizar(id, { ...dto, cor: dto.cor?.toLowerCase() });
      return toCategoriaDTO(c);
    } catch (e) {
      throw this.traduzir(e);
    }
  }

  async reordenar(ids: string[]) {
    await this.categorias.definirOrdem(ids);
  }

  async excluir(id: string) {
    if (!(await this.categorias.buscarPorId(id))) throw new NotFoundError("Categoria");
    if ((await this.lancamentos.contarPorCategoria(id)) > 0) {
      throw new ConflictError("A categoria tem lançamentos. Mova-os antes de excluir.");
    }
    try {
      await this.categorias.excluir(id);
    } catch {
      throw new ConflictError("A categoria está em uso por uma recorrência.");
    }
  }

  private traduzir(e: unknown) {
    const msg = String((e as { cause?: { message?: string } })?.cause?.message ?? e);
    return msg.includes("categorias_escopo_nome_uq") || msg.includes("duplicate")
      ? new ConflictError("Já existe uma categoria com esse nome neste escopo.")
      : e;
  }
}
