import { container } from "@/server/container";
import { rota } from "@/server/lib/http";

export const POST = rota(async (_r, { corpo }) => container.reserva.registrarSaida(await corpo()), { status: 201 });
