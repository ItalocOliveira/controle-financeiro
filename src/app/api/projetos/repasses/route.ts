import { container } from "@/server/container";
import { rota } from "@/server/lib/http";

/** POST marca o repasse de um terceiro na competência como pago; DELETE desfaz */
export const POST = rota(async (_r, { corpo }) => container.projetos.marcarRepasse(await corpo()));
export const DELETE = rota(async (_r, { corpo }) => container.projetos.desfazerRepasse(await corpo()));
