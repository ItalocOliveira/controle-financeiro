import { container } from "@/server/container";
import { rota } from "@/server/lib/http";

export const GET = rota(() => container.clientes.listar());
export const POST = rota(async (_r, { corpo }) => container.clientes.criar(await corpo()), { status: 201 });
