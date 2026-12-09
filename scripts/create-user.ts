/**
 * Cria o usuário de acesso (não há cadastro público).
 *   npm run user:create -- --nome "Seu Nome" --email voce@exemplo.com
 * A senha é pedida no terminal (ou via variável SENHA).
 */
import "./env";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { createDb } from "../src/server/db/client";
import { criarUsuarioSchema } from "../src/server/dto/auth.dto";
import { validar } from "../src/server/lib/validar";
import { UsuarioRepository } from "../src/server/repositories/usuario.repository";
import { AuthService } from "../src/server/services/auth.service";

const { values } = parseArgs({ options: { nome: { type: "string" }, email: { type: "string" } } });
let senha = process.env.SENHA;
if (!senha) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  senha = await rl.question("Senha (mín. 10 caracteres): ");
  rl.close();
}
const dto = validar(criarUsuarioSchema, { nome: values.nome, email: values.email, senha });
const u = await new AuthService(new UsuarioRepository(createDb())).criarUsuario(dto);
console.log(`Usuário criado: ${u.email}`);
process.exit(0);
