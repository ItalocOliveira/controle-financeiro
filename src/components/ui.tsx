"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition, type ReactNode } from "react";
import { mascaraDinheiro, nomeCompetencia, paraCentavos, somarMes } from "@/lib/format";
import { Icone } from "./icone";

export function Chip({ cor, icone, nome }: { cor: string; icone: string; nome: string }) {
  return (
    <span className="chip" style={{ "--c": cor } as React.CSSProperties}>
      <Icone nome={icone} />
      {nome}
    </span>
  );
}

/**
 * Barra de carregamento global: enquanto alguma navegação ou atualização estiver pendente,
 * <html data-carregando> mostra a barra no topo (ver globals.css). Um contador evita que
 * uma transição que termina apague a barra de outra que ainda está em andamento.
 */
let pendentes = 0;
export function useIndicadorCarregando(pendente: boolean) {
  useEffect(() => {
    if (!pendente) return;
    pendentes++;
    document.documentElement.dataset.carregando = "";
    return () => {
      pendentes--;
      if (!pendentes) delete document.documentElement.dataset.carregando;
    };
  }, [pendente]);
}

/** atualiza parâmetros da URL (competência, escopo, aba) mantendo os demais */
export function useParametros() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pendente, start] = useTransition();
  useIndicadorCarregando(pendente);
  const href = (mudancas: Record<string, string>) => {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(mudancas)) p.set(k, v);
    return `${pathname}?${p.toString()}`;
  };
  /** `antes` roda dentro da transição: é onde entra o estado otimista (useOptimistic) */
  const definir = (mudancas: Record<string, string>, antes?: () => void) => {
    start(() => {
      antes?.();
      router.push(href(mudancas));
    });
  };
  /** carrega a página de antemão (só no build de produção): o clique depois sai do cache, sem esperar o servidor */
  const preCarregar = (mudancas: Record<string, string>) => router.prefetch(href(mudancas), { kind: "full" });
  return { definir, pendente, href, preCarregar };
}

export function EscopoSeg({ escopo }: { escopo: string }) {
  const { definir, preCarregar } = useParametros();
  const [ativo, setAtivo] = useOptimistic(escopo);
  const outro = escopo === "pessoal" ? "empresa" : "pessoal";
  useEffect(() => {
    preCarregar({ e: outro });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outro]);
  return (
    <div className="seg">
      {(["pessoal", "empresa"] as const).map((e) => (
        <button key={e} className={ativo === e ? "on" : ""} onClick={() => ativo !== e && definir({ e }, () => setAtivo(e))}>
          {e === "pessoal" ? "Pessoal" : "Empresa"}
        </button>
      ))}
    </div>
  );
}

export function MesNav({ competencia }: { competencia: string }) {
  const { definir, preCarregar } = useParametros();
  const [mostrada, setMostrada] = useOptimistic(competencia);
  useEffect(() => {
    // os meses vizinhos ficam prontos para o próximo clique
    preCarregar({ c: somarMes(competencia, -1) });
    preCarregar({ c: somarMes(competencia, 1) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [competencia]);
  const ir = (delta: number) => {
    const alvo = somarMes(mostrada, delta);
    definir({ c: alvo }, () => setMostrada(alvo));
  };
  return (
    <div className="month">
      <button className="btn icon-btn" aria-label="Mês anterior" onClick={() => ir(-1)}>
        <Icone nome="left" />
      </button>
      <b>{nomeCompetencia(mostrada)}</b>
      <button className="btn icon-btn" aria-label="Próximo mês" onClick={() => ir(1)}>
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
  const [atualizando, start] = useTransition();
  useIndicadorCarregando(atualizando);
  const executar = async (fn: () => Promise<unknown>, aoConcluir?: () => void) => {
    setErro(null);
    setOcupado(true);
    try {
      await fn();
      aoConcluir?.();
      start(() => router.refresh());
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

/**
 * Campo de dinheiro com digitação da direita para a esquerda, começando em 0,00 (como nos apps de banco).
 * O valor do estado é o texto formatado ("1.234,56"); converta com paraCentavos. Vazio (nunca digitado) aparece como 0,00.
 */
export function InputDinheiro({ value, onChange, autoFocus }: { value: string; onChange: (valor: string) => void; autoFocus?: boolean }) {
  return (
    <input
      className="input"
      inputMode="numeric"
      autoComplete="off"
      autoFocus={autoFocus}
      value={mascaraDinheiro(value)}
      onChange={(e) => onChange(mascaraDinheiro(e.target.value))}
      onPaste={(e) => {
        // colar "14,99" ou "1.234,56" vale o número inteiro, não dígito a dígito
        const c = paraCentavos(e.clipboardData.getData("text"));
        if (c === null || c < 0) return;
        e.preventDefault();
        onChange(mascaraDinheiro(String(c)));
      }}
    />
  );
}
