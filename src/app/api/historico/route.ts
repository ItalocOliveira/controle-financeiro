import { container } from "@/server/container";
import { rota } from "@/server/lib/http";

export const GET = rota((_r, { query, sessao }) => container.historico.historico({ pessoa: query.get("pessoa") }, sessao?.usuarioId));
