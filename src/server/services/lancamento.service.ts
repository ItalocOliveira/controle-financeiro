import { toLancamentoDTO, type AtualizarLancamentoDTO, type CriarLancamentoDTO, type LancamentoDTO } from "../dto/lancamento.dto";
import type { Escopo } from "../dto/comum.dto";
import { NotFoundError } from "../lib/errors";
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
  ) {}

  /** lista do mês, já agrupada por categoria (ver LancamentoRepository.listarDoMes) */
  async listarDoMes(competencia: string, escopo: Escopo): Promise<LancamentoDTO[]> {
    await this.recorrenciaService.gerarAte(competencia);
    return (await this.lancamentos.listarDoMes(competencia, escopo)).map((r) => toLancamentoDTO(r.lancamento, r.categoria));
  }

  async criar(dto: CriarLancamentoDTO): Promise<LancamentoDTO> {
    if (dto.categoriaId && !(await this.categorias.buscarPorId(dto.categoriaId))) throw new NotFoundError("Categoria");
    await this.validarProjeto(dto.projetoId);
    const competencia = dto.data.slice(0, 7);
    let recorrenciaId: string | null = null;
    if (dto.repetirTodoMes) {
      const r = await this.recorrencias.criar({
        tipo: dto.tipo,
        escopo: dto.escopo,
        categoriaId: dto.categoriaId ?? null,
        clienteId: dto.clienteId ?? null,
        projetoId: dto.escopo === "empresa" ? dto.projetoId ?? null : null,
        descricao: dto.descricao,
        modo: "fixo",
        valorCentavos: total(dto.quantidade, dto.valorUnitCentavos),
        dia: Number(dto.data.slice(8, 10)),
        inicio: competencia,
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
      descricao: dto.descricao,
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
    if (atual.escopo === "pessoal") dto = { ...dto, projetoId: undefined };
    const quantidade = dto.quantidade ?? Number(atual.quantidade);
    const valorUnit = dto.valorUnitCentavos ?? atual.valorUnitCentavos;
    await this.lancamentos.atualizar(id, {
      ...dto,
      competencia: dto.data ? dto.data.slice(0, 7) : undefined,
      quantidade,
      valorUnitCentavos: valorUnit,
      totalCentavos: total(quantidade, valorUnit),
      editadoManualmente: atual.recorrenciaId ? true : undefined,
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
