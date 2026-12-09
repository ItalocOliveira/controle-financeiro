import { container } from "@/server/container";
import { rota } from "@/server/lib/http";

export const PATCH = rota(async (_r, { params, corpo }) => container.recorrencias.atualizar(params.id, await corpo()));
export const DELETE = rota((_r, { params }) => container.recorrencias.excluir(params.id));
