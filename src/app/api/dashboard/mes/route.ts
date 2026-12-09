import { container } from "@/server/container";
import { rota } from "@/server/lib/http";

export const GET = rota((_r, { query, sessao }) =>
  container.dashboard.mes({ competencia: query.get("competencia"), escopo: query.get("escopo") }, sessao?.usuarioId),
);
