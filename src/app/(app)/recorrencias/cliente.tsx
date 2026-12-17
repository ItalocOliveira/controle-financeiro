"use client";

import { useEffect, useState } from "react";
import { api } from "@/components/api";
import { Icone } from "@/components/icone";
import { Campo, Chip, InputDinheiro, Modal, useAcao, useParametros } from "@/components/ui";
import { brl, centavosParaTexto, paraCentavos, pct } from "@/lib/format";
import type { CartaoDTO } from "@/server/dto/cartao.dto";
import type { CategoriaDTO } from "@/server/dto/categoria.dto";
import type { ClienteDTO } from "@/server/dto/cliente.dto";
import type { ProjetoDTO } from "@/server/dto/projeto.dto";
import type { RecorrenciaDTO } from "@/server/dto/recorrencia.dto";
import { CampoProjeto } from "@/components/projetos";

type Tipo = "despesa" | "receita";

export function ListaRecorrencias({ tipo, lista, categorias, clientes, competencia, projetos, cartoes, empresaNome }: {
  tipo: Tipo; lista: RecorrenciaDTO[]; categorias: CategoriaDTO[]; clientes: ClienteDTO[]; competencia: string; projetos: ProjetoDTO[];
  cartoes: CartaoDTO[]; empresaNome: string;
}) {
  const projeto = (id: string | null) => projetos.find((p) => p.id === id);
  const { definir } = useParametros();
  const [modal, setModal] = useState<{ aberto: boolean; item: RecorrenciaDTO | null }>({ aberto: false, item: null });
  const ativas = lista.filter((r) => r.ativa);
  const totalMes = ativas.filter((r) => r.modo !== "percentual").reduce((x, r) => x + r.valorCentavos, 0);
  const grupos: { chave: string; titulo: React.ReactNode; itens: RecorrenciaDTO[] }[] = [];
  for (const r of lista) {
    const chave = r.categoria?.id ?? "receita";
    let g = grupos.find((x) => x.chave === chave);
    if (!g) {
      g = { chave, titulo: r.categoria ? <Chip {...r.categoria} /> : <span className="tag on">Recebimentos</span>, itens: [] };
      grupos.push(g);
    }
    g.itens.push(r);
  }

  return (
    <>
      <div className="top">
        <h1>Recorrências</h1>
        <div className="seg">
          <button className={tipo === "despesa" ? "on" : ""} onClick={() => definir({ t: "despesa" })}>Despesas</button>
          <button className={tipo === "receita" ? "on" : ""} onClick={() => definir({ t: "receita" })}>Recebimentos</button>
        </div>
        <button className="btn primary" onClick={() => setModal({ aberto: true, item: null })}><Icone nome="plus" />Nova recorrência</button>
      </div>
      <p className="hint" style={{ textAlign: "left", margin: "-8px 0 16px" }}>
        As regras ativas geram os lançamentos automaticamente todo mês. Editar um lançamento gerado não altera a regra.
        Recorrências com número de parcelas são excluídas sozinhas depois da última parcela; os lançamentos já gerados continuam.
      </p>
      <div className="grid kpis tres">
        <div className="kpi"><small>Ativas</small><b>{ativas.length}<span className="muted" style={{ fontSize: 13 }}> de {lista.length}</span></b></div>
        <div className="kpi"><small>Total por mês</small><b className={tipo === "receita" ? "good" : ""}>{brl(totalMes)}</b></div>
        <div className="kpi"><small>Com parcelas</small><b>{ativas.filter((r) => r.parcelas).length}</b></div>
      </div>
      {grupos.length === 0 ? <div className="panel vazio">Nenhuma recorrência cadastrada.</div> : grupos.map((g) => (
        <div className="panel grupo" key={g.chave}>
          <h2>{g.titulo}<span className="muted">{g.itens.length} {g.itens.length === 1 ? "regra" : "regras"}</span>
            <b>{brl(g.itens.filter((r) => r.ativa && r.modo !== "percentual").reduce((x, r) => x + r.valorCentavos, 0))}</b></h2>
          <ul className="lista lanc">
            {g.itens.map((r) => (
              <li key={r.id} style={r.ativa ? undefined : { opacity: 0.55 }}>
                <button type="button" className="txt abre" onClick={() => setModal({ aberto: true, item: r })} aria-label={`Editar ${r.descricao}`}>
                  <b>{r.descricao}</b>
                  <small>
                    dia {r.dia} · {r.escopo === "empresa" ? empresaNome : "pessoal"}
                    {r.parcelas ? ` · ${r.parcelaInicial > 1 ? `parcelas ${r.parcelaInicial} a ${r.parcelas}` : `${r.parcelas}x`}` : ""}
                    {projeto(r.projetoId) && ` · ${projeto(r.projetoId)!.nome}`}
                    {!r.ativa && " · pausada"}
                  </small>
                </button>
                {r.modo === "percentual" && <span className="tag">{pct(r.percentualBp ?? 0)} dos recebimentos</span>}
                <span className={`val ${tipo === "receita" ? "pos" : ""}`}>{r.modo === "percentual" ? "variável" : brl(r.valorCentavos)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <RecorrenciaModal {...modal} tipoPadrao={tipo} categorias={categorias} clientes={clientes} competencia={competencia} projetos={projetos} cartoes={cartoes} empresaNome={empresaNome}
        onFechar={() => setModal({ aberto: false, item: null })} />
    </>
  );
}

function RecorrenciaModal({ aberto, item, tipoPadrao, categorias, clientes, competencia, projetos, cartoes, empresaNome, onFechar }: {
  aberto: boolean; item: RecorrenciaDTO | null; tipoPadrao: Tipo; categorias: CategoriaDTO[]; clientes: ClienteDTO[]; competencia: string;
  projetos: ProjetoDTO[]; cartoes: CartaoDTO[]; empresaNome: string; onFechar: () => void;
}) {
  const { executar, erro, setErro, ocupado } = useAcao();
  const vazio = { tipo: tipoPadrao, escopo: "empresa", categoriaId: "", clienteId: "", projetoId: "", cartaoId: "", descricao: "", modo: "fixo", valor: "", percentual: "", dia: "5", inicio: competencia, fim: "", parcelas: "", parcelaInicial: "1", ativa: true };
  const [f, setF] = useState(vazio);

  useEffect(() => {
    if (!aberto) return;
    setErro(null);
    setF(item ? {
      tipo: item.tipo, escopo: item.escopo, categoriaId: item.categoria?.id ?? "", clienteId: item.cliente?.id ?? "", projetoId: item.projetoId ?? "",
      cartaoId: item.cartaoId ?? "", parcelaInicial: String(item.parcelaInicial),
      descricao: item.descricao, modo: item.modo, valor: centavosParaTexto(item.valorCentavos),
      percentual: item.percentualBp ? String(item.percentualBp / 100).replace(".", ",") : "", dia: String(item.dia),
      inicio: item.inicio, fim: item.fim ?? "", parcelas: item.parcelas ? String(item.parcelas) : "", ativa: item.ativa,
    } : { ...vazio, tipo: tipoPadrao, clienteId: clientes.find((c) => c.ativo)?.id ?? "", projetoId: clientes.find((c) => c.ativo)?.projetoId ?? "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, item]);

  const cats = categorias.filter((c) => c.escopo === f.escopo && c.tipo === "despesa");
  useEffect(() => {
    if (f.tipo === "despesa" && !cats.some((c) => c.id === f.categoriaId)) setF((x) => ({ ...x, categoriaId: cats[0]?.id ?? "" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.escopo, f.tipo]);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });

  function salvar() {
    const receita = f.tipo === "receita";
    const corpo = {
      tipo: f.tipo, escopo: receita ? "empresa" : f.escopo,
      categoriaId: receita ? null : f.categoriaId || null,
      clienteId: receita ? f.clienteId || null : null,
      projetoId: receita || f.escopo === "empresa" ? f.projetoId || null : null,
      cartaoId: receita ? null : f.cartaoId || null,
      descricao: f.descricao || (receita ? "Mensalidade" : ""),
      modo: receita ? "fixo" : f.modo,
      valorCentavos: f.modo === "fixo" || receita ? paraCentavos(f.valor) ?? 0 : 0,
      percentualBp: f.modo === "percentual" && !receita ? Math.round(Number(f.percentual.replace(",", ".")) * 100) || null : null,
      dia: Number(f.dia), inicio: f.inicio, fim: f.fim || null, parcelas: f.parcelas ? Number(f.parcelas) : null,
      parcelaInicial: f.parcelas ? Number(f.parcelaInicial) || 1 : null, ativa: f.ativa,
    };
    executar(() => (item ? api(`/api/recorrencias/${item.id}`, "PATCH", corpo) : api("/api/recorrencias", "POST", corpo)), onFechar);
  }
  function excluir() {
    if (item && confirm("Excluir esta recorrência? Os lançamentos já gerados continuam.")) executar(() => api(`/api/recorrencias/${item.id}`, "DELETE"), onFechar);
  }

  const receita = f.tipo === "receita";
  return (
    <Modal titulo={item ? "Editar recorrência" : receita ? "Novo recebimento recorrente" : "Nova despesa recorrente"} aberto={aberto} onFechar={onFechar}
      acoes={<>
        {item && <button className="btn danger" style={{ marginRight: "auto" }} onClick={excluir} disabled={ocupado}>Excluir</button>}
        <button className="btn" onClick={onFechar}>Cancelar</button>
        <button className="btn primary" onClick={salvar} disabled={ocupado}>Salvar</button>
      </>}>
      {!item && (
        <Campo rotulo="Tipo">
          <div className="seg">
            <button className={!receita ? "on" : ""} onClick={() => setF({ ...f, tipo: "despesa" })}>Despesa</button>
            <button className={receita ? "on" : ""} onClick={() => setF({ ...f, tipo: "receita", modo: "fixo" })}>Recebimento</button>
          </div>
        </Campo>
      )}
      {receita ? (
        <Campo rotulo="Cliente">
          <select className="input" value={f.clienteId}
            onChange={(e) => setF({ ...f, clienteId: e.target.value, projetoId: clientes.find((c) => c.id === e.target.value)?.projetoId ?? f.projetoId })}>
            {clientes.length === 0 && <option value="">Cadastre um cliente primeiro</option>}
            {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}{c.ativo ? "" : " (inativo)"}</option>)}
          </select>
        </Campo>
      ) : (
        <div className="two">
          <Campo rotulo="Escopo">
            <select className="input" value={f.escopo} onChange={set("escopo")}><option value="empresa">Empresa</option><option value="pessoal">Pessoal</option></select>
          </Campo>
          <Campo rotulo="Categoria">
            <select className="input" value={f.categoriaId} onChange={set("categoriaId")}>{cats.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
          </Campo>
        </div>
      )}
      {(receita || f.escopo === "empresa") && (
        <CampoProjeto projetos={projetos} valor={f.projetoId} onChange={(v) => setF({ ...f, projetoId: v })} empresaNome={empresaNome} />
      )}
      <Campo rotulo="Descrição"><input className="input" value={f.descricao} onChange={set("descricao")} placeholder={receita ? "Mensalidade" : "Ex.: Hostinger"} /></Campo>
      <div className="two">
        {!receita && (
          <Campo rotulo="Valor">
            <select className="input" value={f.modo} onChange={set("modo")}><option value="fixo">Fixo</option><option value="percentual">% dos recebimentos do mês</option></select>
          </Campo>
        )}
        {f.modo === "percentual" && !receita
          ? <Campo rotulo="Percentual (%)"><input className="input" inputMode="decimal" value={f.percentual} onChange={set("percentual")} placeholder="6" /></Campo>
          : <Campo rotulo="Quantia (R$)"><InputDinheiro value={f.valor} onChange={(v) => setF({ ...f, valor: v })} /></Campo>}
      </div>
      {!receita && cartoes.length > 0 && (
        <Campo rotulo="Cartão">
          <select className="input" value={f.cartaoId} onChange={set("cartaoId")}>
            <option value="">Sem cartão</option>
            {cartoes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </Campo>
      )}
      <div className="two">
        <Campo rotulo="Dia do mês"><input className="input" type="number" min={1} max={31} value={f.dia} onChange={set("dia")} /></Campo>
        <Campo rotulo="Nº de parcelas (opcional)"><input className="input" type="number" min={1} value={f.parcelas} onChange={set("parcelas")} placeholder="sem fim" /></Campo>
      </div>
      {f.parcelas && (
        <Campo rotulo="Parcela do mês de início">
          <input className="input" type="number" min={1} max={Number(f.parcelas) || undefined} value={f.parcelaInicial} onChange={set("parcelaInicial")} />
          <p className="hint" style={{ textAlign: "left" }}>
            Compra já em andamento: se o mês de início é a parcela 4 de 5, informe 4. Depois da última parcela a recorrência é excluída.
          </p>
        </Campo>
      )}
      <div className="two">
        <Campo rotulo="Início"><input className="input" type="month" value={f.inicio} onChange={set("inicio")} /></Campo>
        <Campo rotulo="Fim (opcional)"><input className="input" type="month" value={f.fim} onChange={set("fim")} /></Campo>
      </div>
      <label className="check"><input type="checkbox" checked={f.ativa} onChange={set("ativa")} /> Ativa</label>
      {erro && <div className="erro-box">{erro}</div>}
    </Modal>
  );
}
