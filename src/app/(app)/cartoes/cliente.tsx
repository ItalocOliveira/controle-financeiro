"use client";

import { useEffect, useState } from "react";
import { api } from "@/components/api";
import { Icone } from "@/components/icone";
import { Campo, Modal, useAcao } from "@/components/ui";
import type { CartaoDTO } from "@/server/dto/cartao.dto";

export function ListaCartoes({ cartoes }: { cartoes: CartaoDTO[] }) {
  const [modal, setModal] = useState<{ aberto: boolean; item: CartaoDTO | null }>({ aberto: false, item: null });
  return (
    <>
      <div className="top">
        <h1>Cartões</h1>
        <button className="btn primary" onClick={() => setModal({ aberto: true, item: null })}><Icone nome="plus" />Novo cartão</button>
      </div>
      <p className="hint" style={{ textAlign: "left", margin: "-8px 0 16px" }}>
        Informe só o nome e o dia de fechamento da fatura. Ao lançar uma compra no cartão, o mês de cobrança sai sozinho:
        até o dia de fechamento conta no mês da compra; depois, no mês seguinte. Você pode trocar o mês em cada lançamento.
      </p>
      <div className="panel">
        {cartoes.length === 0 ? <p className="vazio">Nenhum cartão cadastrado.</p> : (
          <div className="scroll">
            <table style={{ minWidth: 420 }}>
              <thead><tr><th>Cartão</th><th>Fechamento</th><th>Vencimento</th><th /></tr></thead>
              <tbody>
                {cartoes.map((c) => (
                  <tr key={c.id}>
                    <td><b>{c.nome}</b></td>
                    <td>todo dia {c.diaFechamento}</td>
                    <td>{c.diaVencimento ? `todo dia ${c.diaVencimento}` : <span className="muted">não informado</span>}</td>
                    <td className="r"><button className="btn icon-btn" aria-label="Editar" onClick={() => setModal({ aberto: true, item: c })}><Icone nome="pencil" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <CartaoModal {...modal} onFechar={() => setModal({ aberto: false, item: null })} />
    </>
  );
}

function CartaoModal({ aberto, item, onFechar }: { aberto: boolean; item: CartaoDTO | null; onFechar: () => void }) {
  const { executar, erro, setErro, ocupado } = useAcao();
  const [f, setF] = useState({ nome: "", diaFechamento: "10", diaVencimento: "" });

  useEffect(() => {
    if (!aberto) return;
    setErro(null);
    setF(item ? { nome: item.nome, diaFechamento: String(item.diaFechamento), diaVencimento: item.diaVencimento ? String(item.diaVencimento) : "" } : { nome: "", diaFechamento: "10", diaVencimento: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, item]);

  function salvar() {
    const corpo = { nome: f.nome, diaFechamento: Number(f.diaFechamento), diaVencimento: f.diaVencimento ? Number(f.diaVencimento) : null };
    executar(() => (item ? api(`/api/cartoes/${item.id}`, "PATCH", corpo) : api("/api/cartoes", "POST", corpo)), onFechar);
  }
  function excluir() {
    if (item && confirm(`Excluir o cartão "${item.nome}"? Os lançamentos continuam, só perdem o vínculo com ele.`)) {
      executar(() => api(`/api/cartoes/${item.id}`, "DELETE"), onFechar);
    }
  }

  return (
    <Modal titulo={item ? "Editar cartão" : "Novo cartão"} aberto={aberto} onFechar={onFechar}
      acoes={<>
        {item && <button className="btn danger" style={{ marginRight: "auto" }} onClick={excluir} disabled={ocupado}>Excluir</button>}
        <button className="btn" onClick={onFechar}>Cancelar</button>
        <button className="btn primary" onClick={salvar} disabled={ocupado}>Salvar</button>
      </>}>
      <Campo rotulo="Nome"><input className="input" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} placeholder="Ex.: Cartão principal" autoFocus /></Campo>
      <Campo rotulo="Dia de fechamento da fatura">
        <input className="input" type="number" min={1} max={31} value={f.diaFechamento} onChange={(e) => setF({ ...f, diaFechamento: e.target.value })} />
      </Campo>
      <p className="hint" style={{ textAlign: "left" }}>Compras feitas depois desse dia entram na fatura do mês seguinte.</p>
      <Campo rotulo="Dia de vencimento da fatura (opcional)">
        <input className="input" type="number" min={1} max={31} value={f.diaVencimento} onChange={(e) => setF({ ...f, diaVencimento: e.target.value })} placeholder="Ex.: 10" />
      </Campo>
      <p className="hint" style={{ textAlign: "left" }}>Usado em &ldquo;Falta pagar&rdquo; e &ldquo;Próxima conta&rdquo; do mês. Sem ele, vale o dia de fechamento.</p>
      {erro && <div className="erro-box">{erro}</div>}
    </Modal>
  );
}
