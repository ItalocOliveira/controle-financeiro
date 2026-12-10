import type { Metadata } from "next";
import { lerFiltros, type SP } from "@/lib/params";
import { container } from "@/server/container";
import { REGRAS } from "@/server/lib/regras";
import { ListaRecorrencias } from "./cliente";

export const metadata: Metadata = { title: "Recorrências" };

export default async function RecorrenciasPage({ searchParams }: { searchParams: SP }) {
  const { sp, competencia } = await lerFiltros(searchParams);
  const tipo = sp.t === "receita" ? "receita" : "despesa";
  const [lista, categorias, clientes, projetos, cartoes] = await Promise.all([
    container.recorrencias.listar({ tipo }),
    container.categorias.listar({}),
    container.clientes.listar(),
    container.projetos.listar(),
    container.cartoes.listar(),
  ]);
  return <ListaRecorrencias tipo={tipo} lista={lista} categorias={categorias} clientes={clientes} competencia={competencia}
    projetos={projetos} cartoes={cartoes} empresaNome={REGRAS.nomeEmpresa} />;
}
