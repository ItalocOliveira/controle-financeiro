import { container } from "@/server/container";
import { rota } from "@/server/lib/http";

/** POST marca o recebimento do cliente na competência como recebido; DELETE desfaz */
export const POST = rota(async (_r, { corpo }) => container.clientes.marcarRecebido(await corpo()));
export const DELETE = rota(async (_r, { corpo }) => container.clientes.desmarcarRecebido(await corpo()));
