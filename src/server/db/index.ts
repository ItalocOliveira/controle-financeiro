import "server-only";
import { createDb, type Db } from "./client";

/**
 * Instância única do banco por processo (sobrevive ao hot reload do Next em dev).
 * - DATABASE_URL definido → Postgres (Neon em produção)
 * - DATABASE_URL vazio    → PGlite (Postgres embutido) em ./.data/pglite, para desenvolvimento local
 *
 * A conexão só é aberta no primeiro uso: importar este módulo (ex.: durante o build) não abre o banco.
 */
const g = globalThis as unknown as { __db?: Db };
const real = () => (g.__db ??= createDb());

export const db: Db = new Proxy({} as Db, {
  get(_alvo, prop) {
    const r = real();
    const v = Reflect.get(r, prop, r);
    return typeof v === "function" ? v.bind(r) : v;
  },
});
export type { Db };
