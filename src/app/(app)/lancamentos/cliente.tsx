"use client";

import { useState } from "react";
import { api } from "@/components/api";
import { Icone } from "@/components/icone";
import { LancamentoModal } from "@/components/lancamento-modal";
import { SaidaReservaModal } from "@/components/saida-reserva-modal";
import { Chip, useAcao } from "@/components/ui";
import { brl, dataBR } from "@/lib/format";
import type { CartaoDTO } from "@/server/dto/cartao.dto";
import type { CategoriaDTO } from "@/server/dto/categoria.dto";
import type { LancamentoDTO } from "@/server/dto/lancamento.dto";
import type { ProjetoDTO } from "@/server/dto/projeto.dto";
import type { ReservaDTO } from "@/server/dto/reserva.dto";

export function ListaLancamentos({ lista, categorias, escopo, competencia, cabecalho, projetos, cartoes, empresaNome }: {
  lista: LancamentoDTO[]; categorias: CategoriaDTO[]; escopo: "pessoal" | "empresa"; competencia: string; cabecalho: React.ReactNode;
  projetos: ProjetoDTO[]; cartoes: CartaoDTO[]; empresaNome: string;
}) {
  const projeto = (id: string | null) => projetos.find((p) => p.id === id);
  const cartao = (id: string | null) => cartoes.find((c) => c.id === id);
  const [modal, setModal] = useState<{ aberto: boolean; item: LancamentoDTO | null }>({ aberto: false, item: null });
  const [filtro, setFiltro] = useState<"todos" | "despesa" | "receita">("todos");
  const [busca, setBusca] = useState("");

  const soma = (l: LancamentoDTO[]) => l.reduce((s, x) => s + x.totalCentavos, 0);
  const receitas = soma(lista.filter((l) => l.tipo === "receita"));
  const despesas = soma(lista.filter((l) => l.tipo === "despesa"));
  const saldo = receitas - despesas;

  const termo = busca.trim().toLowerCase();
  const visiveis = lista.filter((l) =>
    (filtro === "todos" || l.tipo === filtro) &&
    (!termo || [l.descricao, l.categoria?.nome, cartao(l.cartaoId)?.nome].some((t) => t?.toLowerCase().includes(termo))));

  // grupos na ordem da lista (já vem por categoria); recebimentos num grupo só
  const grupos: { chave: string; titulo: React.ReactNode; itens: LancamentoDTO[] }[] = [];
  for (const l of visiveis) {
    const chave = l.tipo === "receita" ? "receita" : l.categoria?.id ?? "sem";
    let g = grupos.find((x) => x.chave === chave);
    if (!g) {
      g = { chave, titulo: l.tipo === "receita" ? <span className="tag on">Recebimentos</span> : l.categoria ? <Chip {...l.categoria} /> : <span className="tag">Sem categoria</span>, itens: [] };
      grupos.push(g);
    }
    g.itens.push(l);
  }
  grupos.sort((a, b) => Number(b.chave === "receita") - Number(a.chave === "receita"));

  return (
    <>
      <div className="top">
        {cabecalho}
        <button className="btn primary" onClick={() => setModal({ aberto: true, item: null })}><Icone nome="plus" />Novo</button>
      </div>

      <div className="grid kpis tres">
        <div className="kpi"><small>Receitas</small><b className="good">{brl(receitas)}</b></div>
        <div className="kpi"><small>Despesas</small><b className="bad">{brl(despesas)}</b></div>
        <div className="kpi"><small>{escopo === "empresa" ? "Resultado" : "Saldo"}</small><b className={saldo >= 0 ? "good" : "bad"}>{brl(saldo)}</b></div>
      </div>

      <div className="filtros">
        <div className="abas" role="tablist">
          {([["todos", "Todos"], ["despesa", "Despesas"], ["receita", "Receitas"]] as const).map(([k, r]) => (
            <button key={k} role="tab" aria-selected={filtro === k} className={filtro === k ? "on" : ""} onClick={() => setFiltro(k)}>{r}</button>
          ))}
        </div>
        <input className="input" type="search" placeholder="Buscar descrição, categoria ou cartão" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>

      {grupos.length === 0 ? <div className="panel vazio">{lista.length === 0 ? "Nenhum lançamento neste mês." : "Nada encontrado com esse filtro."}</div> : grupos.map((g) => (
        <div className="panel grupo" key={g.chave}>
          <h2>{g.titulo}<span className="muted">{g.itens.length} {g.itens.length === 1 ? "item" : "itens"}</span><b className={g.chave === "receita" ? "pos" : ""}>{brl(soma(g.itens))}</b></h2>
          <ul className="lista lanc">
            {g.itens.map((l) => (
              <li key={l.id}>
                <button type="button" className="txt abre" onClick={() => setModal({ aberto: true, item: l })} aria-label={`Editar ${l.descricao}`}>
                  <b>{l.descricao}</b>
                  <small>
                    {dataBR(l.data).slice(0, 5)}
                    {cartao(l.cartaoId) && ` · ${cartao(l.cartaoId)!.nome}`}
                    {projeto(l.projetoId) && ` · ${projeto(l.projetoId)!.nome}`}
                    {l.recorrente && " · recorrente"}
                    {l.quantidade !== 1 && ` · ${l.quantidade.toLocaleString("pt-BR")} un.`}
                  </small>
                </button>
                {l.status === "pendente" && <span className="tag warn">{l.tipo === "receita" ? "a receber" : "a pagar"}</span>}
                <span className={`val ${l.tipo === "receita" ? "pos" : ""}`}>{l.tipo === "receita" ? "+ " : ""}{brl(l.totalCentavos)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <LancamentoModal aberto={modal.aberto} lancamento={modal.item} onFechar={() => setModal({ aberto: false, item: null })}
        escopo={escopo} categorias={categorias} competencia={competencia} projetos={projetos} cartoes={cartoes} empresaNome={empresaNome} />
    </>
  );
}

export function SaidasReserva({ reserva }: { reserva: ReservaDTO }) {
  const [aberto, setAberto] = useState(false);
  const { executar } = useAcao();
  return (
    <div className="panel" style={{ marginTop: 18, borderColor: "color-mix(in srgb,#4dd0e1 35%,var(--line))" }}>
      <h2>
        <Icone nome="piggy-bank" style={{ color: "#4dd0e1" }} />Saídas da reserva
        <span className="tag">movimento de caixa · não soma nas despesas</span>
        <button className="btn" onClick={() => setAberto(true)}><Icone nome="plus" />Registrar saída</button>
      </h2>
      {reserva.saidasMes.length ? (
        <div className="scroll">
          <table style={{ minWidth: 480 }}>
            <thead><tr><th>Data</th><th>Motivo</th><th className="r">Valor</th><th /></tr></thead>
            <tbody>
              {reserva.saidasMes.map((s) => (
                <tr key={s.id}>
                  <td>{dataBR(s.data)}</td><td>{s.motivo}</td>
                  <td className="r" style={{ color: "var(--bad)" }}>− {brl(s.valorCentavos)}</td>
                  <td className="r"><button className="btn icon-btn" aria-label="Excluir saída" onClick={() => confirm("Excluir esta saída?") && executar(() => api(`/api/reserva/saidas/${s.id}`, "DELETE"))}><Icone nome="trash" /></button></td>
                </tr>
              ))}
              <tr><td colSpan={2}><b>Total de saídas no mês</b></td><td className="r"><b style={{ color: "var(--bad)" }}>− {brl(reserva.saidasMesCentavos)}</b></td><td /></tr>
            </tbody>
          </table>
        </div>
      ) : <p className="hint" style={{ textAlign: "left" }}>Nenhuma saída da reserva neste mês.</p>}
      <p className="hint" style={{ textAlign: "left", marginTop: 10 }}>Saldo da reserva ao fim do mês: <b>{brl(reserva.saldoCentavos)}</b></p>
      <SaidaReservaModal aberto={aberto} onFechar={() => setAberto(false)} reserva={reserva} />
    </div>
  );
}
