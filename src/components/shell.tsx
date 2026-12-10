"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "./api";
import { useIndicadorCarregando } from "./ui";
import { Icone } from "./icone";

const VIEWS = [
  { href: "/mes", rotulo: "Mês", icone: "layout" },
  { href: "/ano", rotulo: "Ano", icone: "chart" },
  { href: "/lancamentos", rotulo: "Lançamentos", icone: "list" },
  { href: "/recorrencias", rotulo: "Recorrências", icone: "repeat" },
  { href: "/clientes", rotulo: "Clientes", icone: "users" },
  { href: "/projetos", rotulo: "Projetos", icone: "briefcase" },
  { href: "/historico", rotulo: "Histórico", icone: "history" },
  { href: "/categorias", rotulo: "Categorias", icone: "tag" },
  { href: "/cartoes", rotulo: "Cartões", icone: "credit-card" },
];
const V = (href: string) => VIEWS.find((v) => v.href === href)!;

/** pares que viram um único item com switch na barra do celular */
const PARES: [string, string][] = [["/mes", "/ano"], ["/lancamentos", "/recorrencias"], ["/clientes", "/projetos"], ["/categorias", "/cartoes"]];

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const sp = useSearchParams();
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  const [ultimo, setUltimo] = useState<Record<string, string>>({});

  useEffect(() => {
    const par = PARES.find((p) => p.includes(pathname));
    if (par) setUltimo((u) => ({ ...u, [par[0]]: pathname }));
  }, [pathname]);

  async function sair() {
    await api("/api/auth/logout", "POST").catch(() => {});
    window.location.href = "/login";
  }

  const link = (v: (typeof VIEWS)[number]) => (
    <Link key={v.href} href={v.href + qs} className={`nav ${pathname === v.href ? "on" : ""}`}>
      <Icone nome={v.icone} />
      {v.rotulo}
      <Pendente />
    </Link>
  );

  const sw = ([a, b]: [string, string]) => {
    const on = pathname === a || pathname === b;
    const atual = on ? pathname : ultimo[a] ?? a;
    const destino = on ? (pathname === a ? b : a) : atual;
    return (
      <Link key={a} href={destino + qs} className={`nav vswitch ${on ? "on" : ""}`}>
        <span className="sw-pill">
          <i className={atual === a ? "on" : ""}><Icone nome={V(a).icone} /></i>
          <i className={atual === b ? "on" : ""}><Icone nome={V(b).icone} /></i>
        </span>
        {V(atual).rotulo}
        <Pendente />
      </Link>
    );
  };

  return (
    <div id="app">
      <aside>
        <div className="logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" />
          Controle Financeiro
        </div>
        {VIEWS.map(link)}
        <div className="spacer" />
        <button className="nav" onClick={sair}>
          <Icone nome="logout" />
          Sair
        </button>
      </aside>
      <main id="main">{children}</main>
      <nav className="tabbar">
        {PARES.map(sw)}
        {link(V("/historico"))}
      </nav>
    </div>
  );
}

/** marca o item da navegação clicado enquanto a página nova carrega */
function Pendente() {
  const { pending } = useLinkStatus();
  useIndicadorCarregando(pending);
  return <span aria-hidden className={`nav-pendente ${pending ? "on" : ""}`} />;
}
