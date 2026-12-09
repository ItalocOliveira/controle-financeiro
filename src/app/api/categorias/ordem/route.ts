import { container } from "@/server/container";
import { rota } from "@/server/lib/http";

export const PUT = rota(async (_r, { corpo }) => container.categorias.reordenar(await corpo()));
