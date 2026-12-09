import type { Metadata } from "next";
import { EscopoSeg } from "@/components/ui";
import { lerFiltros, type SP } from "@/lib/params";
import { container } from "@/server/container";
import { GradeCategorias } from "./cliente";

export const metadata: Metadata = { title: "Categorias" };

export default async function CategoriasPage({ searchParams }: { searchParams: SP }) {
  const { escopo } = await lerFiltros(searchParams);
  const categorias = await container.categorias.listar({ escopo });
  return <GradeCategorias categorias={categorias} escopo={escopo} seletor={<EscopoSeg escopo={escopo} />} />;
}
