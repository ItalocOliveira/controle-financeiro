"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { nomeCompetencia, somarMes } from "@/lib/format";
import { Icone } from "./icone";

export function Chip({ cor, icone, nome }: { cor: string; icone: string; nome: string }) {
  return (
    <span className="chip" style={{ "--c": cor } as React.CSSProperties}>
      <Icone nome={icone} />
      {nome}
    </span>
  );
}

/** atualiza parâmetros da URL (competência, escopo, aba) mantendo os demais */
export function useParametros() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pendente, start] = useTransition();
  const definir = (mudancas: Record<string, string>) => {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(mudancas)) p.set(k, v);
    start(() => router.push(`${pathname}?${p.toString()}`));
  };
  return { definir, pendente };
}

export function EscopoSeg({ escopo }: { escopo: string }) {
  const { definir } = useParametros();
  return (
    <div className="seg">
      {(["pessoal", "empresa"] as const).map((e) => (
        <button key={e} className={escopo === e ? "on" : ""} onClick={() => definir({ e })}>
          {e === "pessoal" ? "Pessoal" : "Empresa"}
        </button>
      ))}
    </div>
  );
}

export function MesNav({ competencia }: { competencia: string }) {
  const { definir } = useParametros();
  return (
    <div className="month">
      <button className="btn icon-btn" aria-label="Mês anterior" onClick={() => definir({ c: somarMes(competencia, -1) })}>
        <Icone nome="left" />
      </button>
      <b>{nomeCompetencia(competencia)}</b>
      <button className="btn icon-btn" aria-label="Próximo mês" onClick={() => definir({ c: somarMes(competencia, 1) })}>
        <Icone nome="right" />
      </button>
    </div>
  );
}

export function Modal({ titulo, aberto, onFechar, children, acoes }: {
  titulo: string; aberto: boolean; onFechar: () => void; children: ReactNode; acoes?: ReactNode;
}) {
  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberto, onFechar]);
  if (!aberto) return null;
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <div className="modal" role="dialog" aria-modal aria-label={titulo}>
        <h2>{titulo}</h2>
        {children}
        {acoes && <div className="actions">{acoes}</div>}
      </div>
    </div>
  );
}

export function Campo({ rotulo, children, erro }: { rotulo: string; children: ReactNode; erro?: string }) {
  return (
    <div className="field">
      <label>{rotulo}</label>
      {children}
      {erro && <span className="erro">{erro}</span>}
    </div>
  );
}

/** executa uma ação assíncrona com estado de carregando/erro e atualiza a página ao concluir */
export function useAcao() {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const executar = async (fn: () => Promise<unknown>, aoConcluir?: () => void) => {
    setErro(null);
    setOcupado(true);
    try {
      await fn();
      aoConcluir?.();
      router.refresh();
      return true;
    } catch (e) {
      setErro((e as Error).message);
      return false;
    } finally {
      setOcupado(false);
    }
  };
  return { executar, erro, setErro, ocupado };
}
