import type { Metadata } from "next";
import { MesNav } from "@/components/ui";
import { lerFiltros, type SP } from "@/lib/params";
import { container } from "@/server/container";
import { REGRAS } from "@/server/lib/regras";
import { PainelClientes } from "./cliente";

export const metadata: Metadata = { title: "Clientes" };

export default async function ClientesPage({ searchParams }: { searchParams: SP }) {
  const { competencia } = await lerFiltros(searchParams);
  const [painel, projetos] = await Promise.all([container.clientes.painel({ competencia }), container.projetos.listar()]);
  return <PainelClientes painel={painel} nav={<MesNav competencia={competencia} />} projetos={projetos} empresaNome={REGRAS.nomeEmpresa} />;
}
