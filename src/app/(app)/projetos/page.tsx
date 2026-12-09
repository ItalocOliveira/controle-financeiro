import type { Metadata } from "next";
import { lerFiltros, type SP } from "@/lib/params";
import { container } from "@/server/container";
import { PainelProjetos } from "./cliente";

export const metadata: Metadata = { title: "Projetos" };

export default async function ProjetosPage({ searchParams }: { searchParams: SP }) {
  const { sp, competencia } = await lerFiltros(searchParams);
  const ano = /^\d{4}$/.test(String(sp.a ?? "")) ? Number(sp.a) : Number(competencia.slice(0, 4));
  const painel = await container.projetos.painel({ ano });
  return <PainelProjetos painel={painel} />;
}
