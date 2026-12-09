import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESSAO, verificarSessao } from "@/server/auth/token";

/** Rotas acessíveis sem sessão. Todo o resto exige login. */
const PUBLICAS = ["/login", "/api/auth/login", "/api/auth/logout", "/api/cron/"];

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLICAS.some((p) => pathname === p || pathname.startsWith(p))) return NextResponse.next();

  const sessao = await verificarSessao(req.cookies.get(COOKIE_SESSAO)?.value);
  if (sessao) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ erro: "Não autenticado.", codigo: "nao_autenticado" }, { status: 401 });
  }
  const url = new URL("/login", req.url);
  if (pathname !== "/") url.searchParams.set("de", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  // ignora arquivos estáticos, ícones, manifest e service worker
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo.png|icons/|manifest.webmanifest|sw.js).*)"],
};
