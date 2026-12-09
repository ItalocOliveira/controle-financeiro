/**
 * Liga um sócio a um usuário do app: a parte desse sócio no lucro da empresa passa a ser a receita do Pessoal.
 * Uso: npm run socio:vincular -- --email voce@exemplo.com --socio "Nome do sócio"
 */
import "./env";
import { eq } from "drizzle-orm";
import { createDb } from "../src/server/db/client";
import { socios, usuarios } from "../src/server/db/schema";

const arg = (nome: string) => {
  const i = process.argv.indexOf(`--${nome}`);
  return i > -1 ? process.argv[i + 1] : undefined;
};
const email = arg("email")?.toLowerCase();
const nomeSocio = arg("socio");
if (!email || !nomeSocio) {
  console.error('Uso: npm run socio:vincular -- --email voce@exemplo.com --socio "Nome do sócio"');
  process.exit(1);
}

const db = createDb();
const [u] = await db.select().from(usuarios).where(eq(usuarios.email, email));
if (!u) {
  console.error(`Usuário não encontrado: ${email}`);
  process.exit(1);
}
const lista = await db.select().from(socios);
const s = lista.find((x) => x.nome.toLowerCase() === nomeSocio.toLowerCase());
if (!s) {
  console.error(`Sócio não encontrado: ${nomeSocio}. Sócios: ${lista.map((x) => x.nome).join(", ")}`);
  process.exit(1);
}
await db.update(socios).set({ usuarioId: null }).where(eq(socios.usuarioId, u.id));
await db.update(socios).set({ usuarioId: u.id }).where(eq(socios.id, s.id));
console.log(`Sócio ${s.nome} vinculado a ${u.email}.`);
process.exit(0);
