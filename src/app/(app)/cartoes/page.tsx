import type { Metadata } from "next";
import { container } from "@/server/container";
import { ListaCartoes } from "./cliente";

export const metadata: Metadata = { title: "Cartões" };

export default async function CartoesPage() {
  const cartoes = await container.cartoes.listar();
  return <ListaCartoes cartoes={cartoes} />;
}
