import { container } from "@/server/container";
import { rota } from "@/server/lib/http";

export const GET = rota((_r, { query }) =>
  container.lancamentos.listar({ competencia: query.get("competencia"), escopo: query.get("escopo") }),
);
export const POST = rota(async (_r, { corpo }) => container.lancamentos.criar(await corpo()), { status: 201 });
