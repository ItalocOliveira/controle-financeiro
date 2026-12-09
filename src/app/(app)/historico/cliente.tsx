"use client";

import { useMemo, useState } from "react";
import { Icone } from "@/components/icone";
import { Chip, useParametros } from "@/components/ui";
import { brl, MESES, nomeCompetencia } from "@/lib/format";
import type { HistoricoDTO } from "@/server/dto/resultado.dto";

const curto = (c: string) => `${MESES[Number(c.slice(5)) - 1].slice(0, 3)}/${c.slice(2, 4)}`;
const pcTexto = (v: number, total: number) => (total ? `${((v / total) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%` : "0%");

export function PainelHistorico({ historico: h, anoInicial }: { historico: HistoricoDTO; anoInicial: string }) {
  const { definir } = useParametros();
  const anos = [...new Set(h.meses.map((m) => m.slice(0, 4)))].reverse();
  const [periodo, setPeriodo] = useState(anos.includes(anoInicial) ? anoInicial : "tudo");
  const [origem, setOrigem] = useState<string | null>(null);
  const pessoa = h.pessoa;
  const socio = pessoa?.tipo === "socio";

  const noPeriodo = (m: string) => periodo === "tudo" || m.startsWith(periodo);
  const doPeriodo = useMemo(() => h.entradas.filter((e) => noPeriodo(e.competencia)), [h.entradas, periodo]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = doPeriodo.reduce((s, e) => s + e.valorCentavos, 0);
  const origens = [...new Map(h.entradas.map((e) => [e.origem.id, e.origem])).values()];
  const porOrigem = origens
    .map((o) => ({ ...o, v: doPeriodo.filter((e) => e.origem.id === o.id).reduce((s, e) => s + e.valorCentavos, 0) }))
    .filter((o) => o.v !== 0)
    .sort((a, b) => b.v - a.v);
  const mesesCom = new Set(doPeriodo.map((e) => e.competencia)).size || 1;
  const deProjetos = porOrigem.filter((o) => o.id !== "operacao").reduce((s, o) => s + o.v, 0);
  const pendente = doPeriodo.filter((e) => e.pendente).reduce((s, e) => s + e.valorCentavos, 0);
  const nomePer = periodo === "tudo" ? "desde o início" : periodo.length === 4 ? `em ${periodo}` : `em ${nomeCompetencia(periodo)}`;

  let acc = 0;
  const positivos = porOrigem.filter((o) => o.v > 0);
  const somaPos = positivos.reduce((s, o) => s + o.v, 0);
  const fatias = positivos.map((o) => { const a = acc; acc += (o.v / somaPos) * 360; return `${o.cor} ${a}deg ${acc}deg`; }).join(",");

  const escopo = periodo === "tudo" ? h.meses : h.meses.filter((m) => m.startsWith(periodo.slice(0, 4)));
  const doMes = (m: string, o?: string) => h.entradas.filter((e) => e.competencia === m && (!o || e.origem.id === o)).reduce((s, e) => s + e.valorCentavos, 0);
  const max = Math.max(...escopo.map((m) => doMes(m, origem ?? undefined)), 1);
  const linhas = doPeriodo
    .filter((e) => !origem || e.origem.id === origem)
    .sort((a, b) => b.competencia.localeCompare(a.competencia) || a.origem.nome.localeCompare(b.origem.nome));

  return (
    <>
      <div className="top">
        <h1>Histórico</h1>
        <div className="seg">
          {h.pessoas.map((p) => (
            <button key={p.chave} className={p.chave === pessoa?.chave ? "on" : ""} onClick={() => definir({ p: p.chave })}>
              {p.nome}{p.voce && <> <span className="tag on">você</span></>}{p.tipo === "terceiro" && <> <span className="tag">terceiro</span></>}
            </button>
          ))}
        </div>
        <select className="input" style={{ width: "auto" }} value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
          <option value="tudo">Desde o início</option>
          {anos.map((a) => <option key={a} value={a}>Ano {a}</option>)}
          {[...h.meses].reverse().map((m) => <option key={m} value={m}>{nomeCompetencia(m)}</option>)}
        </select>
      </div>
      {!pessoa ? <div className="panel vazio">Cadastre os sócios para ver o histórico.</div> : (
        <>
          <p className="hint" style={{ textAlign: "left", margin: "-8px 0 18px" }}>
            {socio
              ? <>Tudo o que <b>{pessoa.voce ? "você" : pessoa.nome}</b> recebeu como sócio, separado pela origem: a operação própria e cada projeto.</>
              : <>Repasses a <b>{pessoa.nome}</b> pelos projetos em que participa como terceiro.</>}
          </p>

          <div className="grid kpis">
            <div className="kpi"><small>Recebido {nomePer}</small><b className="good">{brl(total)}</b></div>
            <div className="kpi"><small>Média por mês</small><b>{brl(Math.round(total / mesesCom))}</b><div className="sub">{mesesCom} {mesesCom > 1 ? "meses" : "mês"} com valores</div></div>
            <div className="kpi"><small>Principal origem</small><b style={{ fontSize: 18 }}>{porOrigem[0]?.nome ?? "—"}</b>
              {porOrigem[0] && <div className="sub">{pcTexto(porOrigem[0].v, total)} do total</div>}</div>
            {socio
              ? <div className="kpi"><small>Vindo de projetos</small><b>{pcTexto(deProjetos, total)}</b><div className="sub">{brl(deProjetos)}</div></div>
              : <div className="kpi"><small>Ainda a receber</small><b className={pendente ? "warn" : ""}>{brl(pendente)}</b><div className="sub">{pendente ? "repasse pendente" : "tudo pago"}</div></div>}
          </div>

          <div className="grid row2" style={{ marginTop: 0, marginBottom: 18 }}>
            <div className="panel">
              <h2><Icone nome="briefcase" />De onde vem o dinheiro</h2>
              <div className="donut-wrap">
                <div className="donut-css" style={{ background: fatias ? `conic-gradient(${fatias})` : "var(--line)" }}>
                  <span><div>{brl(total)}<small>{nomePer}</small></div></span>
                </div>
                <div className="orig">
                  {porOrigem.length === 0 && <p className="hint">Nada recebido neste período.</p>}
                  {porOrigem.map((o) => (
                    <button key={o.id} style={{ "--c": o.cor } as React.CSSProperties} className={origem === o.id ? "on" : origem ? "off" : ""}
                      onClick={() => setOrigem(origem === o.id ? null : o.id)}>
                      <i /><span>{o.nome}</span><b>{pcTexto(o.v, total)}</b>
                      <span className="barra"><em style={{ width: `${Math.max((o.v / (total || 1)) * 100, 0)}%` }} /></span>
                      <small>{brl(o.v)}</small>
                    </button>
                  ))}
                </div>
              </div>
              <p className="note">Clique numa origem para filtrar o gráfico e o extrato.</p>
            </div>
            <div className="panel">
              <h2><Icone nome="chart" />Mês a mês</h2>
              <div className="meses">
                {escopo.map((m) => {
                  const t = doMes(m, origem ?? undefined);
                  return (
                    <button key={m} className={`m ${periodo === m ? "sel" : ""}`} onClick={() => setPeriodo(periodo === m ? m.slice(0, 4) : m)}>
                      <em>{t ? brl(t).replace("R$", "").replace(/,\d\d$/, "").trim() : ""}</em>
                      <div className="col">
                        {origens.filter((o) => !origem || o.id === origem).map((o) => {
                          const v = doMes(m, o.id);
                          return v > 0 ? <i key={o.id} title={`${o.nome}: ${brl(v)}`} style={{ "--c": o.cor, height: (v / max) * 170 } as React.CSSProperties} /> : null;
                        })}
                      </div>
                      <small>{curto(m)}</small>
                    </button>
                  );
                })}
              </div>
              <p className="note">Clique num mês para ver só ele.</p>
            </div>
          </div>

          <div className="panel">
            <h2><Icone nome="list" />Extrato{origem && <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>· só {origens.find((o) => o.id === origem)?.nome}</span>}</h2>
            {linhas.length === 0 ? <p className="vazio">Nada neste período.</p> : (
              <div className="scroll">
                <table style={{ minWidth: 640 }}>
                  <thead><tr><th>Competência</th><th>Origem</th><th>Como foi calculado</th><th className="r">Valor</th><th className="r">% do período</th></tr></thead>
                  <tbody>
                    {linhas.map((e, i) => (
                      <tr key={i}>
                        <td style={{ whiteSpace: "nowrap" }}>{nomeCompetencia(e.competencia)}</td>
                        <td><Chip cor={e.origem.cor} icone={e.origem.id === "operacao" ? "building" : "briefcase"} nome={e.origem.nome} /></td>
                        <td className="muted" style={{ fontSize: 13 }}>{e.regra}{e.pendente && <> <span className="tag warn">a pagar</span></>}</td>
                        <td className="r">{brl(e.valorCentavos)}</td>
                        <td className="r muted">{pcTexto(e.valorCentavos, total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
