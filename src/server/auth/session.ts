import "server-only";
import { cookies } from "next/headers";
import { UnauthorizedError } from "../lib/errors";
import { assinarSessao, COOKIE_SESSAO, DURACAO_SESSAO_S, verificarSessao } from "./token";
import type { SessaoDTO } from "../dto/auth.dto";

export async function sessaoAtual() {
  return verificarSessao((await cookies()).get(COOKIE_SESSAO)?.value);
}

export async function exigirSessao(): Promise<SessaoDTO> {
  const s = await sessaoAtual();
  if (!s) throw new UnauthorizedError();
  return s;
}

export async function abrirSessao(s: SessaoDTO) {
  (await cookies()).set(COOKIE_SESSAO, await assinarSessao(s), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_SESSAO_S,
  });
}

export async function encerrarSessao() {
  (await cookies()).delete(COOKIE_SESSAO);
}
