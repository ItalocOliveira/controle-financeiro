"use client";

import { useEffect, useState } from "react";
import { api } from "@/components/api";
import { Icone } from "@/components/icone";
import { Campo, Modal, useAcao } from "@/components/ui";
import { ICONES_CATEGORIA, ROTULO_ICONE } from "@/lib/icones";
import type { CategoriaDTO } from "@/server/dto/categoria.dto";

const CORES = ["#7c9cff", "#3ecf8e", "#ff6b6b", "#ffb454", "#b388ff", "#4dd0e1", "#f06292", "#aed581", "#ffd54f", "#90a4ae"];

export function GradeCategorias({ categorias, escopo, seletor }: { categorias: CategoriaDTO[]; escopo: "pessoal" | "empresa"; seletor: React.ReactNode }) {
  const [modal, setModal] = useState<{ aberto: boolean; item: CategoriaDTO | null }>({ aberto: false, item: null });
  const { executar } = useAcao();

  function mover(i: number, d: number) {
    const ids = categorias.map((c) => c.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    executar(() => api("/api/categorias/ordem", "PUT", { ids }));
  }

  return (
    <>
      <div className="top">
        <h1>Categorias</h1>
        {seletor}
        <button className="btn primary" onClick={() => setModal({ aberto: true, item: null })}><Icone nome="plus" />Nova categoria</button>
      </div>
      <p className="hint" style={{ textAlign: "left", margin: "-8px 0 16px" }}>A ordem dos cards define a ordem dos blocos em Lançamentos e Recorrências.</p>
      <div className="grid cats">
        {categorias.map((c, i) => (
          <div key={c.id} className="cat" style={{ "--c": c.cor, cursor: "pointer" } as React.CSSProperties} onClick={() => setModal({ aberto: true, item: c })}>
            <div className="ic"><Icone nome={c.icone} /></div>
            <h3>{c.nome}</h3>
            <small>
              {c.ehReserva ? "Reserva em caixa · " : ""}Clique para editar
              <span style={{ float: "right" }} onClick={(e) => e.stopPropagation()}>
                {i > 0 && <button className="btn icon-btn" style={{ width: 26, height: 26 }} aria-label="Mover para antes" onClick={() => mover(i, -1)}><Icone nome="left" size={14} /></button>}
                {i < categorias.length - 1 && <button className="btn icon-btn" style={{ width: 26, height: 26, marginLeft: 4 }} aria-label="Mover para depois" onClick={() => mover(i, 1)}><Icone nome="right" size={14} /></button>}
              </span>
            </small>
          </div>
        ))}
      </div>
      <CategoriaModal {...modal} escopo={escopo} onFechar={() => setModal({ aberto: false, item: null })} />
    </>
  );
}

function CategoriaModal({ aberto, item, escopo, onFechar }: { aberto: boolean; item: CategoriaDTO | null; escopo: "pessoal" | "empresa"; onFechar: () => void }) {
  const { executar, erro, setErro, ocupado } = useAcao();
  const [f, setF] = useState({ nome: "", cor: CORES[0], icone: "circle-ellipsis", escopo: escopo as string, ehReserva: false });
  useEffect(() => {
    if (!aberto) return;
    setErro(null);
    setF(item ? { nome: item.nome, cor: item.cor, icone: item.icone, escopo: item.escopo, ehReserva: item.ehReserva }
      : { nome: "", cor: CORES[0], icone: "circle-ellipsis", escopo, ehReserva: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, item]);

  function salvar() {
    executar(() => (item ? api(`/api/categorias/${item.id}`, "PATCH", f) : api("/api/categorias", "POST", f)), onFechar);
  }
  function excluir() {
    if (item && confirm(`Excluir a categoria "${item.nome}"?`)) executar(() => api(`/api/categorias/${item.id}`, "DELETE"), onFechar);
  }

  return (
    <Modal titulo={item ? "Editar categoria" : "Nova categoria"} aberto={aberto} onFechar={onFechar}
      acoes={<>
        {item && <button className="btn danger" style={{ marginRight: "auto" }} onClick={excluir} disabled={ocupado}>Excluir</button>}
        <button className="btn" onClick={onFechar}>Cancelar</button>
        <button className="btn primary" onClick={salvar} disabled={ocupado}>Salvar</button>
      </>}>
      <Campo rotulo="Nome"><input className="input" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} autoFocus /></Campo>
      <Campo rotulo="Escopo">
        <select className="input" value={f.escopo} onChange={(e) => setF({ ...f, escopo: e.target.value })}>
          <option value="pessoal">Pessoal</option><option value="empresa">Empresa</option>
        </select>
      </Campo>
      <Campo rotulo="Cor">
        <div className="swatches">
          {CORES.map((c) => <div key={c} className={`sw ${c === f.cor ? "on" : ""}`} style={{ "--c": c } as React.CSSProperties} onClick={() => setF({ ...f, cor: c })} />)}
        </div>
        <input type="color" className="input" style={{ height: 38, padding: 4 }} value={f.cor} onChange={(e) => setF({ ...f, cor: e.target.value })} />
      </Campo>
      <Campo rotulo="Ícone">
        <div className="icons">
          {ICONES_CATEGORIA.map((n) => (
            <button key={n} title={ROTULO_ICONE[n]} className={n === f.icone ? "on" : ""} onClick={() => setF({ ...f, icone: n })}><Icone nome={n} /></button>
          ))}
        </div>
      </Campo>
      {f.escopo === "empresa" && (
        <label className="check"><input type="checkbox" checked={f.ehReserva} onChange={(e) => setF({ ...f, ehReserva: e.target.checked })} /> Os lançamentos desta categoria alimentam a Reserva em caixa</label>
      )}
      <div className="field preview">
        <label>Pré-visualização</label>
        <div className="cat" style={{ "--c": f.cor, maxWidth: 230 } as React.CSSProperties}>
          <div className="ic"><Icone nome={f.icone} /></div><h3>{f.nome || "Nova categoria"}</h3><b>R$ 0,00</b>
        </div>
      </div>
      {erro && <div className="erro-box">{erro}</div>}
    </Modal>
  );
}
