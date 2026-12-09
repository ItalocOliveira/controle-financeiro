import { container } from "@/server/container";
import { rota } from "@/server/lib/http";

export const PATCH = rota(async (_r, { params, corpo }) => container.clientes.atualizar(params.id, await corpo()));
export const DELETE = rota((_r, { params }) => container.clientes.excluir(params.id));
