import { container } from "@/server/container";
import { rota } from "@/server/lib/http";

export const DELETE = rota((_r, { params }) => container.reserva.excluirSaida(params.id));
