import { and, asc, desc, eq, isNull, lte, or, gte, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { categorias, clientes, recorrenciaExcecoes, recorrencias, type NovaRecorrencia, type Recorrencia } from "../db/schema";

export class RecorrenciaRepository {
  constructor(private readonly db: Db) {}

  /** ordenadas por categoria (ordem → nome), depois descrição; recebimentos por cliente */
  async listar(filtro: { tipo?: "despesa" | "receita"; escopo?: "pessoal" | "empresa" } = {}) {
    const rows = await this.db
      .select({
        recorrencia: recorrencias,
        categoria: { id: categorias.id, nome: categorias.nome, cor: categorias.cor, icone: categorias.icone, ordem: categorias.ordem },
        cliente: { id: clientes.id, nome: clientes.nome },
      })
      .from(recorrencias)
      .leftJoin(categorias, eq(categorias.id, recorrencias.categoriaId))
      .leftJoin(clientes, eq(clientes.id, recorrencias.clienteId))
      .where(
        and(
          filtro.tipo ? eq(recorrencias.tipo, filtro.tipo) : undefined,
          filtro.escopo ? eq(recorrencias.escopo, filtro.escopo) : undefined,
        ),
      )
      .orderBy(
        desc(recorrencias.escopo),
        sql`${categorias.ordem} asc nulls last`,
        asc(categorias.nome),
        asc(clientes.nome),
        asc(recorrencias.descricao),
      );
    return rows.map((r) => ({
      recorrencia: r.recorrencia,
      categoria: r.categoria?.id ? r.categoria : null,
      cliente: r.cliente?.id ? r.cliente : null,
    }));
  }

  /** recorrências ativas vigentes na competência (início ≤ c ≤ fim) */
  vigentes(competencia: string): Promise<Recorrencia[]> {
    return this.db
      .select()
      .from(recorrencias)
      .where(
        and(
          eq(recorrencias.ativa, true),
          lte(recorrencias.inicio, competencia),
          or(isNull(recorrencias.fim), gte(recorrencias.fim, competencia)),
        ),
      );
  }

  /** recorrências ativas que já começaram até a competência, mesmo as que já terminaram (para gerar os meses antigos) */
  ativasAte(competencia: string): Promise<Recorrencia[]> {
    return this.db.select().from(recorrencias).where(and(eq(recorrencias.ativa, true), lte(recorrencias.inicio, competencia)));
  }

  async buscarPorId(id: string) {
    const [r] = await this.db.select().from(recorrencias).where(eq(recorrencias.id, id)).limit(1);
    return r;
  }

  async doCliente(clienteId: string) {
    return this.db
      .select()
      .from(recorrencias)
      .where(and(eq(recorrencias.clienteId, clienteId), eq(recorrencias.tipo, "receita")));
  }

  async criar(dados: NovaRecorrencia) {
    const [r] = await this.db.insert(recorrencias).values(dados).returning();
    return r;
  }

  async atualizar(id: string, dados: Partial<NovaRecorrencia>) {
    const [r] = await this.db.update(recorrencias).set(dados).where(eq(recorrencias.id, id)).returning();
    return r;
  }

  async excluir(id: string) {
    await this.db.delete(recorrencias).where(eq(recorrencias.id, id));
  }
}

export class RecorrenciaExcecaoRepository {
  constructor(private readonly db: Db) {}

  async registrar(recorrenciaId: string, competencia: string) {
    await this.db.insert(recorrenciaExcecoes).values({ recorrenciaId, competencia }).onConflictDoNothing();
  }

  async daCompetencia(competencia: string) {
    const rows = await this.db
      .select({ id: recorrenciaExcecoes.recorrenciaId })
      .from(recorrenciaExcecoes)
      .where(eq(recorrenciaExcecoes.competencia, competencia));
    return new Set(rows.map((r) => r.id));
  }
}
