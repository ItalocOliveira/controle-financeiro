import { and, asc, eq, max } from "drizzle-orm";
import type { Db } from "../db/client";
import { categorias, type Categoria, type NovaCategoria } from "../db/schema";

export class CategoriaRepository {
  constructor(private readonly db: Db) {}

  listar(filtro: { escopo?: "pessoal" | "empresa" } = {}): Promise<Categoria[]> {
    return this.db
      .select()
      .from(categorias)
      .where(filtro.escopo ? eq(categorias.escopo, filtro.escopo) : undefined)
      .orderBy(asc(categorias.escopo), asc(categorias.ordem), asc(categorias.nome));
  }

  async buscarPorId(id: string) {
    const [c] = await this.db.select().from(categorias).where(eq(categorias.id, id)).limit(1);
    return c;
  }

  async buscarReserva() {
    const [c] = await this.db
      .select()
      .from(categorias)
      .where(and(eq(categorias.escopo, "empresa"), eq(categorias.ehReserva, true)))
      .limit(1);
    return c;
  }

  async proximaOrdem(escopo: "pessoal" | "empresa") {
    const [r] = await this.db
      .select({ m: max(categorias.ordem) })
      .from(categorias)
      .where(eq(categorias.escopo, escopo));
    return (r?.m ?? -1) + 1;
  }

  async criar(dados: NovaCategoria) {
    const [c] = await this.db.insert(categorias).values(dados).returning();
    return c;
  }

  async atualizar(id: string, dados: Partial<NovaCategoria>) {
    const [c] = await this.db.update(categorias).set(dados).where(eq(categorias.id, id)).returning();
    return c;
  }

  async definirOrdem(ids: string[]) {
    await this.db.transaction(async (tx) => {
      for (const [i, id] of ids.entries()) {
        await tx.update(categorias).set({ ordem: i }).where(eq(categorias.id, id));
      }
    });
  }

  async limparReserva(escopo: "pessoal" | "empresa") {
    await this.db.update(categorias).set({ ehReserva: false }).where(eq(categorias.escopo, escopo));
  }

  async excluir(id: string) {
    await this.db.delete(categorias).where(eq(categorias.id, id));
  }
}
