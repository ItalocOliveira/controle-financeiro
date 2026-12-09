import { jwtVerify, SignJWT } from "jose";
import type { SessaoDTO } from "../dto/auth.dto";

/** Assinatura/verificação do token de sessão. Sem dependências de Node: roda também no proxy. */
export const COOKIE_SESSAO = "cf_sessao";
export const DURACAO_SESSAO_S = 60 * 60 * 24 * 7; // 7 dias

function chave() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET ausente ou curto (mínimo 32 caracteres).");
  return new TextEncoder().encode(s);
}

export async function assinarSessao(s: SessaoDTO) {
  return new SignJWT({ nome: s.nome, email: s.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(s.usuarioId)
    .setIssuedAt()
    .setExpirationTime(`${DURACAO_SESSAO_S}s`)
    .sign(chave());
}

export async function verificarSessao(token: string | undefined): Promise<SessaoDTO | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, chave(), { algorithms: ["HS256"] });
    return { usuarioId: payload.sub!, nome: String(payload.nome), email: String(payload.email) };
  } catch {
    return null;
  }
}
