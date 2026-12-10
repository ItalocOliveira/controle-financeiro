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
  const despesas = lista.filter((l) => l.tipo === "despesa");
  const receitas = lista.filter((l) => l.tipo === "receita");

  const linha = (l: LancamentoDTO) => (
    <tr key={l.id}>
      <td>{l.categoria ? <Chip {...l.categoria} /> : <span className="tag">recebimento</span>}</td>
      <td>{l.descricao}{l.recorrente && <> <span className="tag">recorrente</span></>}{cartao(l.cartaoId) && <> <span className="tag">{cartao(l.cartaoId)!.nome}</span></>}{projeto(l.projetoId) && <> <span className="chip" style={{ "--c": projeto(l.projetoId)!.cor } as React.CSSProperties}>{projeto(l.projetoId)!.nome}</span></>}{l.tipo === "receita" && l.status === "pendente" && <> <span className="tag warn">pendente</span></>}</td>
      <td>{dataBR(l.data)}</td>
      <td className="r">{l.quantidade.toLocaleString("pt-BR")}</td>
      <td className={`r ${l.tipo === "receita" ? "pos" : ""}`}>{brl(l.totalCentavos)}</td>
      <td className="r"><button className="btn icon-btn" aria-label="Editar" onClick={() => setModal({ aberto: true, item: l })}><Icone nome="pencil" /></button></td>
    </tr>
  );

  return (
    <>
      <div className="top">
        {cabecalho}
        <button className="btn primary" onClick={() => setModal({ aberto: true, item: null })}><Icone nome="plus" />Novo</button>
      </div>
      <div className="panel">
        {lista.length === 0 ? <p className="vazio">Nenhum lançamento neste mês.</p> : (
          <div className="scroll">
            <table style={{ minWidth: 620 }}>
              <thead><tr><th>Categoria</th><th>Descrição</th><th>Data</th><th className="r">Qtd</th><th className="r">Valor</th><th /></tr></thead>
              <tbody>{despesas.map(linha)}{receitas.map(linha)}</tbody>
            </table>
          </div>
        )}
      </div>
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
