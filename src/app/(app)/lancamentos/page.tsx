import type { Metadata } from "next";
import { EscopoSeg, MesNav } from "@/components/ui";
import { lerFiltros, type SP } from "@/lib/params";
import { container } from "@/server/container";
import { REGRAS } from "@/server/lib/regras";
import { ListaLancamentos, SaidasReserva } from "./cliente";

export const metadata: Metadata = { title: "Lançamentos" };

export default async function LancamentosPage({ searchParams }: { searchParams: SP }) {
  const { competencia, escopo } = await lerFiltros(searchParams);
  // a listagem gera as recorrências pendentes; o resumo da reserva vem depois para já contar com elas
  const lista = await container.lancamentos.listar({ competencia, escopo });
  const [categorias, projetos, cartoes, reserva] = await Promise.all([
    container.categorias.listar({}),
    container.projetos.listar(),
    container.cartoes.listar(),
    escopo === "empresa" ? container.reserva.resumo({ competencia }) : Promise.resolve(null),
  ]);
  return (
    <>
      <ListaLancamentos lista={lista} categorias={categorias} escopo={escopo} competencia={competencia} projetos={projetos} cartoes={cartoes} empresaNome={REGRAS.nomeEmpresa}
        cabecalho={<><h1>Lançamentos</h1><EscopoSeg escopo={escopo} /><MesNav competencia={competencia} /></>} />
      {reserva && <SaidasReserva reserva={reserva} />}
    </>
  );
}
