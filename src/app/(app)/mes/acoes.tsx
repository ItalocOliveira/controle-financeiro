"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/components/api";
import { Icone } from "@/components/icone";
import { Modal } from "@/components/ui";
import { LancamentoModal } from "@/components/lancamento-modal";
import { SaidaReservaModal } from "@/components/saida-reserva-modal";
import { brl, competenciaAtual, nomeCompetencia, pct } from "@/lib/format";
import type { CartaoDTO } from "@/server/dto/cartao.dto";
import type { CategoriaDTO } from "@/server/dto/categoria.dto";
import type { ProjetoDTO } from "@/server/dto/projeto.dto";
import type { ReservaDTO } from "@/server/dto/reserva.dto";

export function AcoesMes(p: { escopo: "pessoal" | "empresa"; competencia: string; categorias: CategoriaDTO[]; projetos: ProjetoDTO[]; cartoes: CartaoDTO[]; empresaNome: string }) {
  const [aberto, setAberto] = useState(false);
  const [pdf, setPdf] = useState(false);
  const [menu, setMenu] = useState(false);
  async function sair() {
    await api("/api/auth/logout", "POST").catch(() => {});
    window.location.href = "/login";
  }
  return (
    <>
      <button className="btn icon-btn" aria-label="Opções" onClick={() => setMenu(true)}><Icone nome="mais" /></button>
      <Modal titulo="Opções" aberto={menu} onFechar={() => setMenu(false)}>
        <div className="opcoes">
          <div className="grupo-op">
            <small>Nesta tela</small>
            <button type="button" onClick={() => { setMenu(false); setPdf(true); }}><Icone nome="file-text" /><span>Relatório do mês em PDF<em>Pessoal ou Empresa, com os lançamentos</em></span></button>
          </div>
          <div className="grupo-op">
            <small>Cadastros</small>
            <Link href="/clientes" onClick={() => setMenu(false)}><Icone nome="users" /><span>Clientes</span></Link>
            <Link href="/categorias" onClick={() => setMenu(false)}><Icone nome="tag" /><span>Categorias</span></Link>
            <Link href="/cartoes" onClick={() => setMenu(false)}><Icone nome="credit-card" /><span>Cartões<em>Fechamento e vencimento da fatura</em></span></Link>
          </div>
          <div className="grupo-op">
            <button type="button" className="sair" onClick={sair}><Icone nome="logout" /><span>Sair</span></button>
          </div>
        </div>
      </Modal>
      <button className="btn primary" onClick={() => setAberto(true)}><Icone nome="plus" />Lançamento</button>
      <LancamentoModal aberto={aberto} onFechar={() => setAberto(false)} {...p} />
      <PdfModal aberto={pdf} onFechar={() => setPdf(false)} escopo={p.escopo} competencia={p.competencia} empresaNome={p.empresaNome} />
    </>
  );
}

const CONTEUDO = {
  pessoal: ["Seu repasse da empresa e de onde vem", "Gastos por categoria", "Saldo do mês e acumulado", "Últimos 6 meses", "Todos os lançamentos"],
  empresa: ["Resultado e divisão do lucro", "Sua parte: renda por projeto, gastos e saldo", "Projetos e repasses a terceiros", "Recebimentos, despesas por categoria e reserva", "Todos os lançamentos"],
};

function PdfModal({ aberto, onFechar, escopo, competencia, empresaNome }: {
  aberto: boolean; onFechar: () => void; escopo: "pessoal" | "empresa"; competencia: string; empresaNome: string;
}) {
  const [tipo, setTipo] = useState(escopo);
  const [detalhe, setDetalhe] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [visto, setVisto] = useState(aberto);
  if (aberto !== visto) {
    // ao abrir, o tipo começa pela aba atual
    setVisto(aberto);
    if (aberto) { setTipo(escopo); setErro(null); }
  }
  const previsto = competencia >= competenciaAtual();

  async function gerar() {
    setOcupado(true);
    setErro(null);
    try {
      const res = await fetch(`/api/relatorios/mes?competencia=${competencia}&escopo=${tipo}&detalhe=${detalhe ? 1 : 0}`);
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.erro ?? "Não foi possível gerar o PDF.");
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `relatorio-${tipo}-${competencia}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      onFechar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível gerar o PDF.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Modal titulo="Gerar PDF do mês" aberto={aberto} onFechar={onFechar}
      acoes={<>
        <button className="btn" onClick={onFechar}>Cancelar</button>
        <button className="btn primary" onClick={gerar} disabled={ocupado}><Icone nome="download" />{ocupado ? "Gerando…" : "Gerar PDF"}</button>
      </>}>
      <p className="hint" style={{ textAlign: "left", marginTop: 0 }}>
        {nomeCompetencia(competencia)}{previsto ? " · mês em aberto, então os valores saem como previstos." : " · mês fechado."}
      </p>
      <div className="opcoes-pdf">
        {(["pessoal", "empresa"] as const).map((k) => (
          <button key={k} type="button" className={`opcao-pdf ${tipo === k ? "on" : ""}`} onClick={() => setTipo(k)}>
            <b><Icone nome={k === "pessoal" ? "user" : "building"} />{k === "pessoal" ? "Pessoal" : empresaNome}</b>
            <ul>{CONTEUDO[k].map((c) => <li key={c}>{c}</li>)}</ul>
          </button>
        ))}
      </div>
      <label className="check" style={{ marginTop: 14 }}>
        <input type="checkbox" checked={detalhe} onChange={(e) => setDetalhe(e.target.checked)} /> Incluir a lista completa de lançamentos
      </label>
      {erro && <div className="erro-box">{erro}</div>}
    </Modal>
  );
}

export function CardReserva({ reserva }: { reserva: ReservaDTO }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div className="kpi" style={{ borderColor: "color-mix(in srgb,#4dd0e1 40%,var(--line))" }}>
      <small style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <Icone nome="piggy-bank" size={14} style={{ color: "#4dd0e1" }} />Capital de giro
      </small>
      <b>{brl(reserva.saldoCentavos)}</b>
      <small>
        <span className="pos">+ {brl(reserva.entradasMesCentavos)}</span> no mês{reserva.regra === "lucro" ? ` (${pct(reserva.percentualBp)} do lucro)` : ""}
        {reserva.saidasMesCentavos > 0 && <> · <span style={{ color: "var(--bad)" }}>− {brl(reserva.saidasMesCentavos)}</span> saídas</>}
      </small>
      <button className="btn" style={{ marginTop: 10, padding: "5px 10px", fontSize: 12, width: "100%" }} onClick={() => setAberto(true)}>Registrar saída</button>
      <SaidaReservaModal aberto={aberto} onFechar={() => setAberto(false)} reserva={reserva} />
    </div>
  );
}
