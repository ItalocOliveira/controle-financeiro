"use client";

import { useEffect, useState } from "react";
import type { CategoriaDTO } from "@/server/dto/categoria.dto";
import type { LancamentoDTO } from "@/server/dto/lancamento.dto";
import type { ProjetoDTO } from "@/server/dto/projeto.dto";
import { CampoProjeto } from "./projetos";
import { centavosParaTexto, hojeISO, paraCentavos } from "@/lib/format";
import { api } from "./api";
import { Campo, Modal, useAcao } from "./ui";

type Props = {
  aberto: boolean;
  onFechar: () => void;
  escopo: "pessoal" | "empresa";
  categorias: CategoriaDTO[];
  competencia: string;
  /** quando informado, edita */
  lancamento?: LancamentoDTO | null;
  projetos?: ProjetoDTO[];
  empresaNome?: string;
};

export function LancamentoModal({ aberto, onFechar, escopo, categorias, competencia, lancamento, projetos = [], empresaNome }: Props) {
  const { executar, erro, setErro, ocupado } = useAcao();
  const cats = categorias.filter((c) => c.escopo === escopo && c.tipo === "despesa");
  const dataPadrao = hojeISO().startsWith(competencia) ? hojeISO() : `${competencia}-01`;
  const [f, setF] = useState({ tipo: "despesa", descricao: "", categoriaId: "", projetoId: "", quantidade: "1", valor: "", data: dataPadrao, repetir: false });

  useEffect(() => {
    if (!aberto) return;
    setErro(null);
    setF(
      lancamento
        ? {
            tipo: lancamento.tipo,
            descricao: lancamento.descricao,
            categoriaId: lancamento.categoria?.id ?? "",
            projetoId: lancamento.projetoId ?? "",
            quantidade: String(lancamento.quantidade),
            valor: centavosParaTexto(lancamento.valorUnitCentavos),
            data: lancamento.data,
            repetir: false,
          }
        : { tipo: "despesa", descricao: "", categoriaId: cats[0]?.id ?? "", projetoId: "", quantidade: "1", valor: "", data: dataPadrao, repetir: false },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, lancamento]);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });

  function salvar() {
    const valor = paraCentavos(f.valor);
    if (valor === null) return setErro("Informe o valor.");
    const quantidade = Number(f.quantidade.replace(",", "."));
    const corpo = {
      descricao: f.descricao,
      categoriaId: f.tipo === "despesa" ? f.categoriaId || null : null,
      projetoId: escopo === "empresa" ? f.projetoId || null : null,
      quantidade,
      valorUnitCentavos: valor,
      data: f.data,
    };
    executar(
      () =>
        lancamento
          ? api(`/api/lancamentos/${lancamento.id}`, "PATCH", corpo)
          : api("/api/lancamentos", "POST", { ...corpo, tipo: f.tipo, escopo, repetirTodoMes: f.repetir }),
      onFechar,
    );
  }

  function excluir() {
    if (!lancamento || !confirm(`Excluir "${lancamento.descricao}"?`)) return;
    executar(() => api(`/api/lancamentos/${lancamento.id}`, "DELETE"), onFechar);
  }

  return (
    <Modal
      titulo={lancamento ? "Editar lançamento" : "Novo lançamento"}
      aberto={aberto}
      onFechar={onFechar}
      acoes={
        <>
          {lancamento && <button className="btn danger" style={{ marginRight: "auto" }} onClick={excluir} disabled={ocupado}>Excluir</button>}
          <button className="btn" onClick={onFechar}>Cancelar</button>
          <button className="btn primary" onClick={salvar} disabled={ocupado}>Salvar</button>
        </>
      }
    >
      {!lancamento && (
        <Campo rotulo="Tipo">
          <div className="seg">
            <button className={f.tipo === "despesa" ? "on" : ""} onClick={() => setF({ ...f, tipo: "despesa" })}>Despesa</button>
            <button className={f.tipo === "receita" ? "on" : ""} onClick={() => setF({ ...f, tipo: "receita" })}>Recebimento</button>
          </div>
        </Campo>
      )}
      {f.tipo === "despesa" && (
        <Campo rotulo="Categoria">
          <select className="input" value={f.categoriaId} onChange={set("categoriaId")}>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </Campo>
      )}
      {escopo === "empresa" && (
        <CampoProjeto projetos={projetos} valor={f.projetoId} onChange={(v) => setF({ ...f, projetoId: v })} empresaNome={empresaNome} />
      )}
      <Campo rotulo="Descrição">
        <input className="input" value={f.descricao} onChange={set("descricao")} placeholder="Ex.: Claude" autoFocus />
      </Campo>
      <div className="two">
        <Campo rotulo="Quantidade"><input className="input" inputMode="decimal" value={f.quantidade} onChange={set("quantidade")} /></Campo>
        <Campo rotulo="Valor unitário (R$)"><input className="input" inputMode="decimal" value={f.valor} onChange={set("valor")} placeholder="0,00" /></Campo>
      </div>
      <Campo rotulo="Data"><input className="input" type="date" value={f.data} onChange={set("data")} /></Campo>
      {!lancamento && (
        <label className="check">
          <input type="checkbox" checked={f.repetir} onChange={set("repetir")} /> Repetir todo mês (criar recorrência)
        </label>
      )}
      {lancamento?.recorrente && <p className="hint" style={{ textAlign: "left" }}>Gerado por recorrência: editar aqui não altera a regra.</p>}
      {erro && <div className="erro-box">{erro}</div>}
    </Modal>
  );
}
