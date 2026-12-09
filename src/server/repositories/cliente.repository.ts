import { asc, desc, eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { clientes, type NovoCliente } from "../db/schema";

export class ClienteRepository {
  constructor(private readonly db: Db) {}

  listar() {
    return this.db.select().from(clientes).orderBy(desc(clientes.ativo), asc(clientes.nome));
  }

  async buscarPorId(id: string) {
    const [c] = await this.db.select().from(clientes).where(eq(clientes.id, id)).limit(1);
    return c;
  }

  async criar(dados: NovoCliente) {
    const [c] = await this.db.insert(clientes).values(dados).returning();
    return c;
  }

  async atualizar(id: string, dados: Partial<NovoCliente>) {
    const [c] = await this.db.update(clientes).set(dados).where(eq(clientes.id, id)).returning();
    return c;
  }

  async excluir(id: string) {
    await this.db.delete(clientes).where(eq(clientes.id, id));
  }
}
