import { container } from "@/server/container";
import { competenciaDe } from "@/server/lib/competencia";
import { UnauthorizedError } from "@/server/lib/errors";
import { rota } from "@/server/lib/http";

/** Vercel Cron (diário): gera os lançamentos recorrentes do mês corrente. */
export const GET = rota(
  async (req) => {
    const segredo = process.env.CRON_SECRET;
    if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) throw new UnauthorizedError();
    return container.recorrencias.gerar(competenciaDe());
  },
  { publica: true },
);
