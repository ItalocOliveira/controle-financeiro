import type { Metadata } from "next";
import { lerFiltros, type SP } from "@/lib/params";
import { sessaoAtual } from "@/server/auth/session";
import { container } from "@/server/container";
import { PainelHistorico } from "./cliente";

export const metadata: Metadata = { title: "Histórico" };

export default async function HistoricoPage({ searchParams }: { searchParams: SP }) {
  const { sp, competencia } = await lerFiltros(searchParams);
  const sessao = await sessaoAtual();
  const historico = await container.historico.historico({ pessoa: typeof sp.p === "string" ? sp.p : null }, sessao?.usuarioId);
  return <PainelHistorico key={historico.pessoa?.chave} historico={historico} anoInicial={competencia.slice(0, 4)} />;
}
