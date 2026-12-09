import { encerrarSessao } from "@/server/auth/session";
import { rota } from "@/server/lib/http";

export const POST = rota(async () => {
  await encerrarSessao();
}, { publica: true });
