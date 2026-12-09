import { container } from "@/server/container";
import { rota } from "@/server/lib/http";

export const GET = rota((_r, { query }) => container.dashboard.ano({ ano: query.get("ano"), escopo: query.get("escopo") }));
