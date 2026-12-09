import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export const PGLITE_DIR = "./.data/pglite";

export function createDb() {
  const url = process.env.DATABASE_URL;
  if (url) {
    const client = postgres(url, { max: 5, prepare: false });
    return drizzlePostgres(client, { schema });
  }
  mkdirSync(PGLITE_DIR, { recursive: true });
  // o tipo de retorno é unificado como o do driver postgres-js (a API de consultas é a mesma)
  return drizzlePglite(new PGlite(PGLITE_DIR), { schema }) as unknown as ReturnType<
    typeof drizzlePostgres<typeof schema>
  >;
}

export type Db = ReturnType<typeof createDb>;
