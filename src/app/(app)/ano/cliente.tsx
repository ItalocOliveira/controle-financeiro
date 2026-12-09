"use client";

import { useRouter } from "next/navigation";
import { BarrasAno } from "@/components/graficos";
import { Icone } from "@/components/icone";
import { useParametros } from "@/components/ui";

export function NavAno({ ano }: { ano: number }) {
  const { definir } = useParametros();
  return (
    <div className="month">
      <button className="btn icon-btn" aria-label="Ano anterior" onClick={() => definir({ a: String(ano - 1) })}><Icone nome="left" /></button>
      <b>{ano}</b>
      <button className="btn icon-btn" aria-label="Próximo ano" onClick={() => definir({ a: String(ano + 1) })}><Icone nome="right" /></button>
    </div>
  );
}

export function GraficoAno({ meses, escopo }: { meses: { mes: string; recebido: number; gasto: number; competencia: string }[]; escopo: string }) {
  const router = useRouter();
  return <BarrasAno dados={meses} onMes={(c) => router.push(`/mes?c=${c}&e=${escopo}`)} />;
}
