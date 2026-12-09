import { abrirSessao } from "@/server/auth/session";
import { container } from "@/server/container";
import { rota } from "@/server/lib/http";

export const POST = rota(
  async (req, { corpo }) => {
    const origem = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    const sessao = await container.auth.login(await corpo(), origem);
    await abrirSessao(sessao);
    return { nome: sessao.nome, email: sessao.email };
  },
  { publica: true },
);
