import "server-only";
import { NextResponse } from "next/server";
import { exigirSessao } from "../auth/session";
import type { SessaoDTO } from "../dto/auth.dto";
import { AppError } from "./errors";

type Ctx = { params: Promise<Record<string, string>> };

/**
 * Adaptador HTTP dos controllers: exige sessão (por padrão), lê corpo/query,
 * e traduz AppError em resposta JSON { erro, codigo, detalhes }.
 */
export function rota(
  fn: (
    req: Request,
    ctx: { params: Record<string, string>; query: URLSearchParams; corpo: () => Promise<unknown>; sessao: SessaoDTO | null },
  ) => Promise<unknown>,
  opts: { publica?: boolean; status?: number } = {},
) {
  return async (req: Request, ctx: Ctx) => {
    try {
      const sessao = opts.publica ? null : await exigirSessao();
      const params = (await ctx?.params) ?? {};
      const query = new URL(req.url).searchParams;
      const corpo = async () => {
        try {
          return await req.json();
        } catch {
          return {};
        }
      };
      const r = await fn(req, { params, query, corpo, sessao });
      if (r === undefined) return new NextResponse(null, { status: 204 });
      return NextResponse.json(r, { status: opts.status ?? 200 });
    } catch (e) {
      if (e instanceof AppError) {
        return NextResponse.json({ erro: e.message, codigo: e.code, detalhes: e.details }, { status: e.status });
      }
      console.error(e);
      return NextResponse.json({ erro: "Erro interno.", codigo: "interno" }, { status: 500 });
    }
  };
}
