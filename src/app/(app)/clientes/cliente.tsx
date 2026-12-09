"use client";

import { CampoProjeto } from "@/components/projetos";
import type { ProjetoDTO } from "@/server/dto/projeto.dto";
import { useEffect, useState } from "react";
import { api } from "@/components/api";
import { Icone } from "@/components/icone";
import { Campo, Modal, useAcao } from "@/components/ui";
import { brl, dataBR, hojeISO, nomeCompetencia, paraCentavos, pct } from "@/lib/format";
import type { ClienteSituacaoDTO, PainelClientesDTO, SituacaoRecebimento } from "@/server/dto/cliente.dto";

const TAG: Record<SituacaoRecebimento, string> = { pago: "on", pendente: "", hoje: "warn", atraso: "bad", sem_cobranca: "" };
const ROTULO: Record<SituacaoRecebimento, string> = { pago: "Recebido", pendente: "A receber", hoje: "Vence hoje", atraso: "Em atraso", sem_cobranca: "Sem cobrança" };

function detalhe(c: ClienteSituacaoDTO) {
  if (c.situacao === "pago") return c.pagoEm ? `recebido em ${dataBR(c.pagoEm).slice(0, 5)}` : "";
  if (c.dias === null) return "";
  if (c.dias < 0) return `${-c.dias} dia${c.dias === -1 ? "" : "s"} em atraso`;
  if (c.dias === 0) return "vence hoje";
  return `vence em ${c.dias} dia${c.dias === 1 ? "" : "s"}`;
}

export function PainelClientes({ painel: p, nav, projetos, empresaNome }: { painel: PainelClientesDTO; nav: React.ReactNode; projetos: ProjetoDTO[]; empresaNome: string }) {
  const { executar, erro } = useAcao();
  const [modal, setModal] = useState<{ aberto: boolean; item: ClienteSituacaoDTO | null }>({ aberto: false, item: null });
  const ativos = p.clientes.filter((c) => c.ativo);
  const atraso = p.atrasoMesCentavos + p.atrasoAnterioresCentavos;
  const prox = ativos.filter((c) => c.situacao === "pendente" || c.situacao === "hoje").sort((a, b) => (a.vencimento ?? "").localeCompare(b.vencimento ?? ""));
  const receber = (clienteId: string, competencia: string) =>
    executar(() => api("/api/clientes/recebimentos", "POST", { clienteId, competencia, pagoEm: hojeISO() }));
  const desfazer = (clienteId: string) => executar(() => api("/api/clientes/recebimentos", "DELETE", { clienteId, competencia: p.competencia }));
  const barra = (v: number) => (p.previstoCentavos ? (v / p.previstoCentavos) * 100 : 0);
  const mini = { padding: "5px 10px", fontSize: 12 };

  return (
    <>
      <div className="top">
        <h1>Clientes</h1>
        {nav}
        <button className="btn primary" onClick={() => setModal({ aberto: true, item: null })}><Icone nome="plus" />Novo cliente</button>
      </div>
      {erro && <div className="erro-box" style={{ marginBottom: 14 }}>{erro}</div>}
      <div className="grid kpis">
        <div className="kpi">
          <small>Previsto no mês · {ativos.length} clientes</small><b>{brl(p.previstoCentavos)}</b>
          <div style={{ height: 6, borderRadius: 6, background: "var(--line)", marginTop: 10, overflow: "hidden", display: "flex" }}>
            <i style={{ width: `${barra(p.recebidoCentavos)}%`, background: "var(--good)" }} />
            <i style={{ width: `${barra(p.atrasoMesCentavos)}%`, background: "var(--bad)" }} />
          </div>
        </div>
        <div className="kpi"><small>Recebido</small><b className="good">{brl(p.recebidoCentavos)}</b><small>{pct(p.previstoCentavos ? Math.round((p.recebidoCentavos / p.previstoCentavos) * 10000) : 0)} do previsto</small></div>
        <div className="kpi"><small>Falta receber</small><b>{brl(p.aReceberCentavos)}</b><small>{prox.length} cobrança(s) no prazo</small></div>
        <div className="kpi" style={{ borderColor: atraso ? "color-mix(in srgb,var(--bad) 45%,var(--line))" : undefined }}>
          <small>Em atraso</small><b className="bad">{brl(atraso)}</b>
          <small>{brl(p.atrasoMesCentavos)} deste mês · {brl(p.atrasoAnterioresCentavos)} de meses anteriores</small>
        </div>
      </div>

      <div className="panel">
        <h2>Recebimentos de {nomeCompetencia(p.competencia)}</h2>
        {p.clientes.length === 0 ? <p className="vazio">Nenhum cliente cadastrado.</p> : (
          <div className="scroll">
            <table style={{ minWidth: 760 }}>
              <thead><tr><th>Cliente</th><th>Vencimento</th><th>Situação</th><th className="r">Valor</th><th className="r">% da receita</th><th /></tr></thead>
              <tbody>
                {p.clientes.map((c) => (
                  <tr key={c.id} style={c.ativo ? undefined : { opacity: 0.5 }}>
                    <td><b>{c.nome}</b><br /><small className="hint">{c.ativo ? "cliente" : "inativo"} desde {dataBR(c.desde).slice(3)}</small></td>
                    <td>{c.vencimento ? dataBR(c.vencimento).slice(0, 5) : "—"}</td>
                    <td>{c.ativo ? <><span className={`tag ${TAG[c.situacao]}`}>{ROTULO[c.situacao]}</span> <small className="hint">{detalhe(c)}</small></> : <span className="tag">inativo</span>}</td>
                    <td className={`r ${c.situacao === "pago" ? "pos" : ""}`}>{brl(c.valorMensalCentavos)}</td>
                    <td className="r">{c.ativo ? pct(c.percentualReceitaBp) : "—"}</td>
                    <td className="r" style={{ whiteSpace: "nowrap" }}>
                      {c.ativo && c.situacao !== "pago" && c.situacao !== "sem_cobranca" && <button className="btn" style={mini} onClick={() => receber(c.id, p.competencia)}>Marcar recebido</button>}
                      {c.situacao === "pago" && <button className="btn" style={mini} onClick={() => desfazer(c.id)}>Desfazer</button>}
                      {" "}<button className="btn icon-btn" aria-label="Editar cliente" onClick={() => setModal({ aberto: true, item: c })}><Icone nome="pencil" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid row2">
        <div className="panel">
          <h2><Icone nome="calendar-clock" />Próximos recebimentos</h2>
          {prox.length ? (
            <table><tbody>{prox.map((c) => (
              <tr key={c.id}><td>dia {c.diaRecebimento}</td><td>{c.nome}</td><td><small className="hint">{detalhe(c)}</small></td><td className="r">{brl(c.valorMensalCentavos)}</td></tr>
            ))}</tbody></table>
          ) : <p className="hint" style={{ textAlign: "left" }}>Nada a receber no prazo neste mês.</p>}
        </div>
        <div className="panel">
          <h2><Icone nome="hand-coins" />Atrasos de meses anteriores</h2>
          {p.atrasosAnteriores.length ? (
            <table><tbody>{p.atrasosAnteriores.map((a) => (
              <tr key={a.cliente.id + a.competencia}>
                <td>{nomeCompetencia(a.competencia).replace(/^(\w{3})\w*/, "$1")}</td><td>{a.cliente.nome}</td>
                <td><span className="tag bad">{a.diasAtraso} dias em atraso</span></td><td className="r">{brl(a.valorCentavos)}</td>
                <td className="r"><button className="btn" style={mini} onClick={() => receber(a.cliente.id, a.competencia)}>Recebido</button></td>
              </tr>
            ))}</tbody></table>
          ) : <p className="hint" style={{ textAlign: "left" }}>Nenhum atraso pendente.</p>}
        </div>
      </div>
      <ClienteModal {...modal} projetos={projetos} empresaNome={empresaNome} onFechar={() => setModal({ aberto: false, item: null })} />
    </>
  );
}

function ClienteModal({ aberto, item, projetos, empresaNome, onFechar }: {
  aberto: boolean; item: ClienteSituacaoDTO | null; projetos: ProjetoDTO[]; empresaNome: string; onFechar: () => void;
}) {
  const { executar, erro, setErro, ocupado } = useAcao();
  const [f, setF] = useState({ nome: "", documento: "", contato: "", valor: "", dia: "5", recorrente: true, ativo: true, projetoId: "" });
  useEffect(() => {
    if (!aberto) return;
    setErro(null);
    setF(item
      ? { nome: item.nome, documento: item.documento ?? "", contato: item.contato ?? "", valor: "", dia: "5", recorrente: false, ativo: item.ativo, projetoId: item.projetoId ?? "" }
      : { nome: "", documento: "", contato: "", valor: "", dia: "5", recorrente: true, ativo: true, projetoId: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, item]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  function salvar() {
    const base = { nome: f.nome, documento: f.documento || null, contato: f.contato || null, projetoId: f.projetoId || null };
    if (item) return executar(() => api(`/api/clientes/${item.id}`, "PATCH", { ...base, ativo: f.ativo }), onFechar);
    const valor = f.recorrente ? paraCentavos(f.valor) : undefined;
    if (f.recorrente && !valor) return setErro("Informe o valor mensal.");
    executar(() => api("/api/clientes", "POST", { ...base, valorMensalCentavos: valor ?? undefined, diaRecebimento: Number(f.dia), desde: hojeISO() }), onFechar);
  }
  function excluir() {
    if (item && confirm(`Excluir ${item.nome}? As recorrências do cliente também serão excluídas.`)) executar(() => api(`/api/clientes/${item.id}`, "DELETE"), onFechar);
  }

  return (
    <Modal titulo={item ? "Editar cliente" : "Novo cliente"} aberto={aberto} onFechar={onFechar}
      acoes={<>
        {item && <button className="btn danger" style={{ marginRight: "auto" }} onClick={excluir} disabled={ocupado}>Excluir</button>}
        <button className="btn" onClick={onFechar}>Cancelar</button>
        <button className="btn primary" onClick={salvar} disabled={ocupado}>Salvar</button>
      </>}>
      <Campo rotulo="Nome"><input className="input" value={f.nome} onChange={set("nome")} autoFocus /></Campo>
      <div className="two">
        <Campo rotulo="CPF/CNPJ (opcional)"><input className="input" value={f.documento} onChange={set("documento")} /></Campo>
        <Campo rotulo="Contato (opcional)"><input className="input" value={f.contato} onChange={set("contato")} /></Campo>
      </div>
      <CampoProjeto projetos={projetos} valor={f.projetoId} onChange={(v) => setF({ ...f, projetoId: v })} empresaNome={empresaNome} />
      {item ? (
        <>
          <label className="check"><input type="checkbox" checked={f.ativo} onChange={set("ativo")} /> Cliente ativo</label>
          <p className="hint" style={{ textAlign: "left" }}>Valor e dia de recebimento ficam na recorrência do cliente (Recorrências → Recebimentos).</p>
        </>
      ) : (
        <>
          <label className="check"><input type="checkbox" checked={f.recorrente} onChange={set("recorrente")} /> Criar recebimento recorrente</label>
          {f.recorrente && (
            <div className="two">
              <Campo rotulo="Valor mensal (R$)"><input className="input" inputMode="decimal" value={f.valor} onChange={set("valor")} placeholder="0,00" /></Campo>
              <Campo rotulo="Dia do recebimento"><input className="input" type="number" min={1} max={31} value={f.dia} onChange={set("dia")} /></Campo>
            </div>
          )}
        </>
      )}
      {erro && <div className="erro-box">{erro}</div>}
    </Modal>
  );
}
