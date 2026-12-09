import { container } from "@/server/container";
import { rota } from "@/server/lib/http";

export const GET = rota((_r, { query }) =>
  container.recorrencias.listar({ tipo: query.get("tipo"), escopo: query.get("escopo") }),
);
export const POST = rota(async (_r, { corpo }) => container.recorrencias.criar(await corpo()), { status: 201 });
