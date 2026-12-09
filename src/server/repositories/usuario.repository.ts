import { eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { usuarios, type Usuario } from "../db/schema";

export class UsuarioRepository {
  constructor(private readonly db: Db) {}

  async buscarPorEmail(email: string): Promise<Usuario | undefined> {
    const [u] = await this.db.select().from(usuarios).where(eq(usuarios.email, email)).limit(1);
    return u;
  }

  async criar(dados: { nome: string; email: string; senhaHash: string }) {
    const [u] = await this.db.insert(usuarios).values(dados).returning();
    return u;
  }

  async contar() {
    return (await this.db.select({ id: usuarios.id }).from(usuarios)).length;
  }
}
