import { container } from "@/server/container";
import { rota } from "@/server/lib/http";

export const GET = rota(() => container.cartoes.listar());
export const POST = rota(async (_r, { corpo }) => container.cartoes.criar(await corpo()), { status: 201 });
