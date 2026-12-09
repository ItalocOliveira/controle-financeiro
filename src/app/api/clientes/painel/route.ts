import { container } from "@/server/container";
import { rota } from "@/server/lib/http";

export const GET = rota((_r, { query }) => container.clientes.painel({ competencia: query.get("competencia") }));
