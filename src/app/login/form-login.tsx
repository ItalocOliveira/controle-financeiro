"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/api";

export function FormLogin() {
  const de = useSearchParams().get("de");
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function entrar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setErro(null);
    setOcupado(true);
    try {
      await api("/api/auth/login", "POST", { email: f.get("email"), senha: f.get("senha") });
      // só redireciona para caminhos internos
      window.location.href = de && de.startsWith("/") && !de.startsWith("//") ? de : "/mes";
    } catch (err) {
      setErro((err as Error).message);
      setOcupado(false);
    }
  }

  return (
    <form className="login-card" onSubmit={entrar}>
      <div className="logo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" />
        Controle Financeiro
      </div>
      <p className="hint" style={{ textAlign: "left", marginTop: 8 }}>Acesso restrito. Entre para continuar.</p>
      <div className="field">
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" className="input" type="email" autoComplete="username" required placeholder="voce@exemplo.com" />
      </div>
      <div className="field">
        <label htmlFor="senha">Senha</label>
        <input id="senha" name="senha" className="input" type="password" autoComplete="current-password" required placeholder="••••••••" />
      </div>
      {erro && <div className="erro-box">{erro}</div>}
      <button className="btn primary block" disabled={ocupado}>{ocupado ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}
