import { asc, eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { cartoes, type Cartao, type NovoCartao } from "../db/schema";

export class CartaoRepository {
  constructor(private readonly db: Db) {}

  listar(): Promise<Cartao[]> {
    return this.db.select().from(cartoes).orderBy(asc(cartoes.nome));
  }

  async buscarPorId(id: string) {
    const [c] = await this.db.select().from(cartoes).where(eq(cartoes.id, id)).limit(1);
    return c;
  }

  async criar(dados: NovoCartao) {
    const [c] = await this.db.insert(cartoes).values(dados).returning();
    return c;
  }

  async atualizar(id: string, dados: Partial<NovoCartao>) {
    const [c] = await this.db.update(cartoes).set(dados).where(eq(cartoes.id, id)).returning();
    return c;
  }

  async excluir(id: string) {
    await this.db.delete(cartoes).where(eq(cartoes.id, id));
  }
}
