// Sobe o `next dev` apontando para o banco de desenvolvimento (DATABASE_URL_DEV do .env.local),
// sem mexer na DATABASE_URL do arquivo. Variáveis já definidas no processo vencem as do .env.local.
import { spawn } from "node:child_process";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
const url = process.env.DATABASE_URL_DEV;
if (!url) {
  console.error("DATABASE_URL_DEV não definida no .env.local.");
  process.exit(1);
}
const filho = spawn("npx", ["next", "dev", ...process.argv.slice(2)], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, DATABASE_URL: url },
});
filho.on("exit", (codigo) => process.exit(codigo ?? 0));
