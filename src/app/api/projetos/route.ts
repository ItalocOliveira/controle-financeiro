import { container } from "@/server/container";
import { rota } from "@/server/lib/http";

export const GET = rota(() => container.projetos.listar());
export const POST = rota(async (_r, { corpo }) => container.projetos.criar(await corpo()), { status: 201 });
