"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

const ABAS = [
  { chave: "resumo", rotulo: "Resumo" },
  { chave: "contas", rotulo: "Contas" },
  { chave: "grafico", rotulo: "Gráfico" },
] as const;
type Chave = (typeof ABAS)[number]["chave"];

/** abas do mês: cada uma é uma visão do mesmo mês; "Ano" leva para a tela do ano */
export function AbasMes({ resumo, contas, grafico, anoHref }: { resumo: ReactNode; contas: ReactNode; grafico: ReactNode; anoHref: string }) {
  const [aba, setAba] = useState<Chave>("resumo");
  const conteudo = { resumo, contas, grafico }[aba];
  return (
    <>
      <div className="abas" role="tablist" aria-label="Visões do mês">
        {ABAS.map((a) => (
          <button key={a.chave} role="tab" aria-selected={aba === a.chave} className={aba === a.chave ? "on" : ""} onClick={() => setAba(a.chave)}>
            {a.rotulo}
          </button>
        ))}
        <Link href={anoHref} role="tab" aria-selected={false}>Ano</Link>
      </div>
      <div role="tabpanel">{conteudo}</div>
    </>
  );
}
