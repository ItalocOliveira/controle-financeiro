import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { compor } from "@/server/compor";
import type { Db } from "@/server/db/client";
import * as schema from "@/server/db/schema";
import type { CriarLancamentoDTO } from "@/server/dto/lancamento.dto";
import type { CriarRecorrenciaDTO } from "@/server/dto/recorrencia.dto";

/**
 * Banco de teste: Postgres em memória (PGlite) com as migrations reais de ./drizzle e os mesmos
 * serviços do app (compor). Nada toca o banco de desenvolvimento nem o Neon.
 */
export async function criarBanco() {
  const pg = new PGlite();
  const db = drizzle(pg, { schema }) as unknown as Db;
  await migrate(db as never, { migrationsFolder: "./drizzle" });
  const app = compor(db);

  /** esvazia as tabelas do app entre os testes (as migrations ficam) */
  async function limpar() {
    const { rows } = await pg.query<{ tablename: string }>("select tablename from pg_tables where schemaname = 'public'");
    if (rows.length) await db.execute(sql.raw(`truncate table ${rows.map((r) => `"${r.tablename}"`).join(", ")} restart identity cascade`));
  }

  return { db, app, limpar, fechar: () => pg.close() };
}
export type Banco = Awaited<ReturnType<typeof criarBanco>>;

let n = 0;

/** categoria de despesa do escopo informado */
export async function categoria(b: Banco, escopo: "pessoal" | "empresa", nome = `Categoria ${++n}`, ehReserva = false) {
  return b.app.services.categoria.criar({ nome, cor: "#7c9cff", icone: "receipt", escopo, tipo: "despesa", ehReserva });
}

/** DTO completo de lançamento (já com os defaults que o Zod aplicaria) */
export function dtoLancamento(p: Partial<CriarLancamentoDTO> & Pick<CriarLancamentoDTO, "escopo" | "data" | "descricao" | "valorUnitCentavos">): CriarLancamentoDTO {
  return { tipo: "despesa", quantidade: 1, repeticao: "nenhuma", parcelaAtual: 1, ...p };
}

/** DTO completo de recorrência */
export function dtoRecorrencia(p: Partial<CriarRecorrenciaDTO> & Pick<CriarRecorrenciaDTO, "escopo" | "descricao" | "dia" | "inicio">): CriarRecorrenciaDTO {
  return { tipo: "despesa", modo: "fixo", valorCentavos: 0, ativa: true, ...p };
}

export async function todosLancamentos(b: Banco) {
  return b.db.select().from(schema.lancamentos);
}
export async function todasRecorrencias(b: Banco) {
  return b.db.select().from(schema.recorrencias);
}

/** sócios da empresa (52% / 48%) e, opcionalmente, o primeiro vinculado a um usuário */
export async function socios(b: Banco, usuarioId?: string) {
  await b.db.insert(schema.socios).values([
    { nome: "Sócio A", percentualBp: 5200, ordem: 0, usuarioId: usuarioId ?? null },
    { nome: "Sócio B", percentualBp: 4800, ordem: 1 },
  ]);
}

export async function usuario(b: Banco) {
  const [u] = await b.db.insert(schema.usuarios).values({ nome: "Usuário Teste", email: `teste${++n}@exemplo.com`, senhaHash: "x" }).returning();
  return u;
}
