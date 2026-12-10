import "server-only";
import { compor } from "./compor";
import { db } from "./db";

/** Raiz de composição do app: monta tudo (ver compor.ts) sobre o banco do processo. Refeito a cada recarga do módulo (hot reload em dev). */
export const container = compor(db);
