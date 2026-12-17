"use client";

import { useState } from "react";
import { api } from "@/components/api";
import { Icone } from "@/components/icone";
import { Chip, useAcao } from "@/components/ui";
import { brl, dataBR } from "@/lib/format";
import type { CartaoDTO } from "@/server/dto/cartao.dto";
import type { LancamentoDTO } from "@/server/dto/lancamento.dto";
import { dataVencimento } from "@/server/lib/competencia";

const soma = (l: LancamentoDTO[]) => l.reduce((s, x) => s + x.totalCentavos, 0);
const dia = (iso: string) => dataBR(iso).slice(0, 5);

type Item =
  | { tipo: "conta"; data: string; l: LancamentoDTO }
  | { tipo: "fatura"; data: string; cartao: CartaoDTO; compras: LancamentoDTO[] };

/** despesas viram uma lista por vencimento; as compras de um mesmo cartão formam uma fatura só */
function montarItens(despesas: LancamentoDTO[], cartoes: CartaoDTO[], competencia: string): Item[] {
  const itens: Item[] = [];
  const porCartao = new Map<string, LancamentoDTO[]>();
  for (const l of despesas) {
    const cartao = cartoes.find((c) => c.id === l.cartaoId);
    if (!cartao) itens.push({ tipo: "conta", data: l.data, l });
    else porCartao.set(cartao.id, [...(porCartao.get(cartao.id) ?? []), l]);
  }
  for (const [id, compras] of porCartao) {
    const cartao = cartoes.find((c) => c.id === id)!;
    itens.push({ tipo: "fatura", data: dataVencimento(competencia, cartao.diaFechamento, cartao.diaVencimento), cartao, compras });
  }
  return itens.sort((a, b) => a.data.localeCompare(b.data));
}

export function ContasMes({ contas, cartoes, competencia }: { contas: LancamentoDTO[]; cartoes: CartaoDTO[]; competencia: string }) {
  const { executar, erro, ocupado } = useAcao();
  const [abertas, setAbertas] = useState<Set<string>>(new Set());
  const receitas = contas.filter((c) => c.tipo === "receita");
  const itens = montarItens(contas.filter((c) => c.tipo === "despesa"), cartoes, competencia);

  const marcar = (lista: LancamentoDTO[], pago: boolean) =>
    executar(() => Promise.all(lista.map((l) => api(`/api/lancamentos/${l.id}`, "PATCH", { status: pago ? "pago" : "pendente" }))));
  const alternar = (id: string) => setAbertas((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });

  if (contas.length === 0) return <div className="panel vazio">Nenhuma conta neste mês.</div>;

  return (
    <div className="contas">
      {erro && <div className="erro-box" style={{ marginTop: 0 }}>{erro}</div>}

      {receitas.length > 0 && (
        <div className="panel">
          <h2>Recebimentos<span className="tag">{brl(soma(receitas))}</span></h2>
          <ul className="lista">
            {receitas.map((l) => (
              <li key={l.id} className={l.status === "pago" ? "ok" : ""}>
                <Marca pago={l.status === "pago"} ocupado={ocupado} rotulo={l.status === "pago" ? "Marcar como a receber" : "Marcar como recebido"} onClick={() => marcar([l], l.status !== "pago")} />
                <div className="txt"><b>{l.descricao}</b><small>{dia(l.data)} · {l.status === "pago" ? "recebido" : "a receber"}</small></div>
                <span className="val pos">+ {brl(l.totalCentavos)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="panel">
        <h2>Despesas<span className="tag">{brl(soma(itens.flatMap((i) => (i.tipo === "conta" ? [i.l] : i.compras))))}</span></h2>
        {itens.length === 0 ? <p className="vazio">Nenhuma despesa neste mês.</p> : (
          <ul className="lista">
            {itens.map((i) => {
              if (i.tipo === "conta") {
                const { l } = i;
                return (
                  <li key={l.id} className={l.status === "pago" ? "ok" : ""}>
                    <Marca pago={l.status === "pago"} ocupado={ocupado} rotulo={l.status === "pago" ? "Marcar como pendente" : "Marcar como paga"} onClick={() => marcar([l], l.status !== "pago")} />
                    <div className="txt">
                      <b>{l.descricao}</b>
                      <small>{dia(l.data)}{l.categoria && <> · <span style={{ color: l.categoria.cor }}>{l.categoria.nome}</span></>}{l.recorrente && " · recorrente"}</small>
                    </div>
                    <span className="val">{brl(l.totalCentavos)}</span>
                  </li>
                );
              }
              const { cartao, compras } = i;
              const quitada = compras.every((c) => c.status === "pago");
              const aberta = abertas.has(cartao.id);
              return (
                <li key={cartao.id} className={`fatura ${quitada ? "ok" : ""}`}>
                  <Marca pago={quitada} ocupado={ocupado} rotulo={quitada ? "Marcar fatura como pendente" : "Marcar fatura como paga"} onClick={() => marcar(compras, !quitada)} />
                  <button type="button" className="txt abre" aria-expanded={aberta} onClick={() => alternar(cartao.id)}>
                    <b><Icone nome="credit-card" size={14} />Fatura {cartao.nome}<Icone nome="down" size={14} className={aberta ? "gira" : ""} /></b>
                    <small>vence {dia(i.data)} · {compras.length} {compras.length === 1 ? "compra" : "compras"}{quitada ? " · paga" : ""}</small>
                  </button>
                  <span className="val">{brl(soma(compras))}</span>
                  {aberta && (
                    <ul className="compras">
                      {compras.map((c) => (
                        <li key={c.id}>
                          <span>{dia(c.data)}</span>
                          <span className="d">{c.descricao}</span>
                          {c.categoria && <Chip {...c.categoria} />}
                          <b>{brl(c.totalCentavos)}</b>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function Marca({ pago, ocupado, rotulo, onClick }: { pago: boolean; ocupado: boolean; rotulo: string; onClick: () => void }) {
  return (
    <button type="button" className={`ck ${pago ? "on" : ""}`} aria-pressed={pago} aria-label={rotulo} title={rotulo} disabled={ocupado} onClick={onClick}>
      <Icone nome="check" size={14} />
    </button>
  );
}
