import { and, asc, count, desc, eq, gte, inArray, isNotNull, lt, lte, min, sql, sum } from "drizzle-orm";
import type { Db } from "../db/client";
import { categorias, lancamentos, recorrencias, type Lancamento, type NovoLancamento } from "../db/schema";

type Escopo = "pessoal" | "empresa";

export interface LancamentoComCategoria {
  lancamento: Lancamento;
  categoria: { id: string; nome: string; cor: string; icone: string; ordem: number } | null;
}

const colunasCategoria = {
  id: categorias.id,
  nome: categorias.nome,
  cor: categorias.cor,
  icone: categorias.icone,
  ordem: categorias.ordem,
};

export class LancamentoRepository {
  constructor(private readonly db: Db) {}

  /**
   * Lista do mês ordenada por categoria (ordem da categoria → nome) e depois por data:
   * lançamentos da mesma categoria ficam sempre juntos, independente da ordem de inserção.
   */
  async listarDoMes(competencia: string, escopo: Escopo, tipo?: "despesa" | "receita"): Promise<LancamentoComCategoria[]> {
    const rows = await this.db
      .select({ lancamento: lancamentos, categoria: colunasCategoria })
      .from(lancamentos)
      .leftJoin(categorias, eq(categorias.id, lancamentos.categoriaId))
      .where(
        and(
          eq(lancamentos.competencia, competencia),
          eq(lancamentos.escopo, escopo),
          tipo ? eq(lancamentos.tipo, tipo) : undefined,
        ),
      )
      .orderBy(
        sql`${categorias.ordem} asc nulls last`,
        asc(categorias.nome),
        asc(lancamentos.data),
        asc(lancamentos.criadoEm),
      );
    return rows.map((r) => ({ lancamento: r.lancamento, categoria: r.categoria?.id ? r.categoria : null }));
  }

  async ultimosDoMes(competencia: string, escopo: Escopo, limite: number) {
    const rows = await this.db
      .select({ lancamento: lancamentos, categoria: colunasCategoria })
      .from(lancamentos)
      .leftJoin(categorias, eq(categorias.id, lancamentos.categoriaId))
      .where(and(eq(lancamentos.competencia, competencia), eq(lancamentos.escopo, escopo), eq(lancamentos.tipo, "despesa")))
      .orderBy(desc(lancamentos.criadoEm))
      .limit(limite);
    return rows.map((r) => ({ lancamento: r.lancamento, categoria: r.categoria?.id ? r.categoria : null }));
  }

  async buscarPorId(id: string) {
    const [l] = await this.db.select().from(lancamentos).where(eq(lancamentos.id, id)).limit(1);
    return l;
  }

  async criar(dados: NovoLancamento) {
    const [l] = await this.db.insert(lancamentos).values(dados).returning();
    return l;
  }

  /** insere ignorando conflito (recorrência + competência já gerada) */
  async criarSeNaoExistir(dados: NovoLancamento) {
    const r = await this.db.insert(lancamentos).values(dados).onConflictDoNothing().returning();
    return r[0];
  }

  async atualizar(id: string, dados: Partial<NovoLancamento>) {
    const [l] = await this.db.update(lancamentos).set(dados).where(eq(lancamentos.id, id)).returning();
    return l;
  }

  async excluir(id: string) {
    await this.db.delete(lancamentos).where(eq(lancamentos.id, id));
  }

  async gerados(competencia: string) {
    return this.db
      .select()
      .from(lancamentos)
      .where(and(eq(lancamentos.competencia, competencia), isNotNull(lancamentos.recorrenciaId)));
  }

  async somaPorTipo(competencia: string, escopo: Escopo, tipo: "despesa" | "receita") {
    const [r] = await this.db
      .select({ total: sum(lancamentos.totalCentavos) })
      .from(lancamentos)
      .where(and(eq(lancamentos.competencia, competencia), eq(lancamentos.escopo, escopo), eq(lancamentos.tipo, tipo)));
    return Number(r?.total ?? 0);
  }

  async totaisPorCategoria(competencia: string, escopo: Escopo) {
    return this.db
      .select({
        categoria: { id: categorias.id, nome: categorias.nome, cor: categorias.cor, icone: categorias.icone, ordem: categorias.ordem },
        total: sum(lancamentos.totalCentavos).mapWith(Number),
        qtd: count(),
      })
      .from(lancamentos)
      .innerJoin(categorias, eq(categorias.id, lancamentos.categoriaId))
      .where(and(eq(lancamentos.competencia, competencia), eq(lancamentos.escopo, escopo), eq(lancamentos.tipo, "despesa")))
      .groupBy(categorias.id);
  }

  /** totais por competência e tipo dentro de um intervalo */
  async totaisPorMes(de: string, ate: string, escopo: Escopo) {
    return this.db
      .select({ competencia: lancamentos.competencia, tipo: lancamentos.tipo, total: sum(lancamentos.totalCentavos).mapWith(Number) })
      .from(lancamentos)
      .where(and(gte(lancamentos.competencia, de), lte(lancamentos.competencia, ate), eq(lancamentos.escopo, escopo)))
      .groupBy(lancamentos.competencia, lancamentos.tipo);
  }

  async totaisPorCategoriaEMes(de: string, ate: string, escopo: Escopo) {
    return this.db
      .select({
        categoriaId: lancamentos.categoriaId,
        competencia: lancamentos.competencia,
        total: sum(lancamentos.totalCentavos).mapWith(Number),
      })
      .from(lancamentos)
      .where(
        and(gte(lancamentos.competencia, de), lte(lancamentos.competencia, ate), eq(lancamentos.escopo, escopo), eq(lancamentos.tipo, "despesa")),
      )
      .groupBy(lancamentos.categoriaId, lancamentos.competencia);
  }

  async somaCategoriaAte(categoriaId: string, ateCompetencia: string) {
    const [r] = await this.db
      .select({ total: sum(lancamentos.totalCentavos) })
      .from(lancamentos)
      .where(and(eq(lancamentos.categoriaId, categoriaId), lte(lancamentos.competencia, ateCompetencia)));
    return Number(r?.total ?? 0);
  }

  async somaCategoriaNoMes(categoriaId: string, competencia: string) {
    const [r] = await this.db
      .select({ total: sum(lancamentos.totalCentavos) })
      .from(lancamentos)
      .where(and(eq(lancamentos.categoriaId, categoriaId), eq(lancamentos.competencia, competencia)));
    return Number(r?.total ?? 0);
  }

  async contarPorCategoria(categoriaId: string) {
    const [r] = await this.db.select({ n: count() }).from(lancamentos).where(eq(lancamentos.categoriaId, categoriaId));
    return r?.n ?? 0;
  }

  /** recebimentos de clientes (lançamentos de receita com cliente) em um intervalo de competências */
  async recebimentosDeClientes(de: string, ate: string, clienteIds?: string[]) {
    return this.db
      .select()
      .from(lancamentos)
      .where(
        and(
          eq(lancamentos.tipo, "receita"),
          isNotNull(lancamentos.clienteId),
          gte(lancamentos.competencia, de),
          lte(lancamentos.competencia, ate),
          clienteIds?.length ? inArray(lancamentos.clienteId, clienteIds) : undefined,
        ),
      );
  }

  async recebimentoDoCliente(clienteId: string, competencia: string) {
    const [l] = await this.db
      .select()
      .from(lancamentos)
      .where(and(eq(lancamentos.clienteId, clienteId), eq(lancamentos.competencia, competencia), eq(lancamentos.tipo, "receita")))
      .orderBy(asc(lancamentos.criadoEm))
      .limit(1);
    return l;
  }

  async recebimentosPendentesAntes(competencia: string) {
    return this.db
      .select()
      .from(lancamentos)
      .where(
        and(
          eq(lancamentos.tipo, "receita"),
          eq(lancamentos.status, "pendente"),
          isNotNull(lancamentos.clienteId),
          lt(lancamentos.competencia, competencia),
        ),
      );
  }

  /**
   * Lançamentos da empresa num intervalo, com o que o cálculo do resultado precisa:
   * projeto, se a categoria é a da reserva e se veio de recorrência percentual (impostos sobre recebimentos).
   */
  async daEmpresaNoPeriodo(de: string, ate: string) {
    return this.db
      .select({
        competencia: lancamentos.competencia,
        tipo: lancamentos.tipo,
        totalCentavos: lancamentos.totalCentavos,
        projetoId: lancamentos.projetoId,
        status: lancamentos.status,
        ehReserva: sql<boolean>`coalesce(${categorias.ehReserva}, false)`,
        percentual: sql<boolean>`coalesce(${recorrencias.modo} = 'percentual', false)`,
      })
      .from(lancamentos)
      .leftJoin(categorias, eq(categorias.id, lancamentos.categoriaId))
      .leftJoin(recorrencias, eq(recorrencias.id, lancamentos.recorrenciaId))
      .where(and(eq(lancamentos.escopo, "empresa"), gte(lancamentos.competencia, de), lte(lancamentos.competencia, ate)));
  }

  async primeiraCompetencia(): Promise<string | null> {
    const [r] = await this.db.select({ c: min(lancamentos.competencia) }).from(lancamentos);
    return r?.c ?? null;
  }

  async definirProjetoDoCliente(clienteId: string, desde: string, projetoId: string | null) {
    await this.db
      .update(lancamentos)
      .set({ projetoId })
      .where(and(eq(lancamentos.clienteId, clienteId), eq(lancamentos.tipo, "receita"), gte(lancamentos.competencia, desde)));
  }

  async contarPorProjeto(projetoId: string) {
    const [r] = await this.db.select({ n: count() }).from(lancamentos).where(eq(lancamentos.projetoId, projetoId));
    return r?.n ?? 0;
  }
}
