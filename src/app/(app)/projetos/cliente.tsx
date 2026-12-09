"use client";

import { useEffect, useState } from "react";
import { api } from "@/components/api";
import { Icone } from "@/components/icone";
import { BotaoRepasse } from "@/components/projetos";
import { Campo, Chip, Modal, useAcao, useParametros } from "@/components/ui";
import { brl, competenciaAtual, nomeCompetencia, pct } from "@/lib/format";
import { ICONES_CATEGORIA } from "@/lib/icones";
import type { PainelProjetosDTO, ProjetoDTO } from "@/server/dto/projeto.dto";

const COR_EMPRESA = "#7c9cff";
const COR_TERCEIRO = "#ffb454";
const CORES = ["#b388ff", "#4dd0e1", "#3ecf8e", "#ffb454", "#ff6b6b", "#ff8fab", "#7c9cff", "#c5e478"];

export function PainelProjetos({ painel: p }: { painel: PainelProjetosDTO }) {
  const { definir } = useParametros();
  const [modal, setModal] = useState<{ aberto: boolean; item: ProjetoDTO | null }>({ aberto: false, item: null });

  return (
    <>
      <div className="top">
        <h1>Projetos</h1>
        <div className="month">
          <button className="btn icon-btn" aria-label="Ano anterior" onClick={() => definir({ a: String(p.ano - 1) })}><Icone nome="left" /></button>
          <b>{p.ano}</b>
          <button className="btn icon-btn" aria-label="Próximo ano" onClick={() => definir({ a: String(p.ano + 1) })}><Icone nome="right" /></button>
        </div>
        <button className="btn primary" onClick={() => setModal({ aberto: true, item: null })}><Icone nome="plus" />Novo projeto</button>
      </div>
      <p className="hint" style={{ textAlign: "left", margin: "-8px 0 6px" }}>
        Cada projeto define quem participa do resultado. O que não tem projeto é da <b>{p.empresaNome} (operação própria)</b>, 100% {p.empresaNome}.
      </p>
      <p className="note" style={{ margin: "0 0 18px" }}>
        Como cada recebimento de projeto é dividido: <b>recebido − impostos − custos do projeto = lucro do projeto</b> → cada participante recebe o seu % do
        lucro → a parte da {p.empresaNome} entra no faturamento da {p.empresaNome}. No fim do mês, o lucro da {p.empresaNome} (depois de todos os repasses e
        despesas) separa a reserva, e o resto é dividido entre os sócios ({p.operacao.socios.map((s) => `${s.nome} ${pct(s.percentualBp)}`).join(" · ")}).
      </p>

      <div className="grid kpis">
        <div className="kpi"><small>Recebido em projetos ({p.ano})</small><b className="good">{brl(p.recebidoCentavos)}</b></div>
        <div className="kpi"><small>Repassado a terceiros</small><b>{brl(p.repassadoCentavos)}</b></div>
        <div className="kpi"><small>A repassar</small><b className={p.aRepassarCentavos ? "warn" : ""}>{brl(p.aRepassarCentavos)}</b>
          <div className="sub">{p.repassesPendentes ? `${p.repassesPendentes} repasse(s) pendente(s)` : "tudo em dia"}</div></div>
        <div className="kpi"><small>Parte da {p.empresaNome} nos projetos</small><b>{brl(p.parteEmpresaCentavos)}</b></div>
      </div>

      <div className="projs">
        <div className="proj" style={{ "--c": COR_EMPRESA } as React.CSSProperties}>
          <header>
            <div className="ic"><Icone nome="building" size={17} /></div>
            <div style={{ flex: 1 }}><h3>{p.empresaNome} (operação própria)</h3><small>Sem terceiros · tudo o que não tem projeto</small></div>
            <span className="tag">padrão</span>
          </header>
          <div className="split"><i style={{ "--c": COR_EMPRESA, flex: 1 } as React.CSSProperties} /></div>
          <div className="flow">
            <div><span>Recebido em {p.ano}</span><b>{brl(p.operacao.recebidoCentavos)}</b></div>
            <div><span>Sócios</span><b>{p.operacao.socios.map((s) => `${s.nome} ${pct(s.percentualBp)}`).join(" · ")}</b></div>
          </div>
        </div>
        {p.projetos.map((x) => (
          <div className="proj" key={x.projeto.id} style={{ "--c": x.projeto.cor, opacity: x.projeto.ativo ? 1 : 0.6 } as React.CSSProperties}>
            <header>
              <div className="ic"><Icone nome={x.projeto.icone} size={17} /></div>
              <div style={{ flex: 1 }}>
                <h3>{x.projeto.nome}</h3>
                <small>{x.projeto.ativo ? "Ativo" : "Encerrado"} · desde {x.projeto.inicio.slice(5)}/{x.projeto.inicio.slice(0, 4)}</small>
              </div>
              <button className="btn sm" onClick={() => setModal({ aberto: true, item: x.projeto })}><Icone nome="pencil" size={14} />Editar</button>
            </header>
            <div className="split">
              {x.projeto.participantes.map((y) => (
                <i key={y.id} style={{ "--c": y.tipo === "empresa" ? COR_EMPRESA : COR_TERCEIRO, flex: y.percentualBp } as React.CSSProperties} />
              ))}
            </div>
            <div className="leg">
              {x.projeto.participantes.map((y) => (
                <span key={y.id} style={{ "--c": y.tipo === "empresa" ? COR_EMPRESA : COR_TERCEIRO } as React.CSSProperties}>
                  <i />{y.tipo === "empresa" ? p.empresaNome : y.nome} {pct(y.percentualBp)}{y.tipo === "terceiro" ? " (terceiro)" : ""}
                </span>
              ))}
            </div>
            <div className="flow" style={{ marginTop: 12 }}>
              <div><span>Recebido em {p.ano}</span><b>{brl(x.recebidoCentavos)}</b></div>
              <div><span>Impostos e custos</span><b>{brl(x.custosCentavos)}</b></div>
              <div><span>Lucro do projeto</span><b>{brl(x.lucroCentavos)}</b></div>
              <div><span>Repassado a terceiros</span><b>{brl(x.repassadoCentavos)}</b></div>
              <div><span>A repassar</span><b className={x.aRepassarCentavos ? "warn" : ""}>{brl(x.aRepassarCentavos)}</b></div>
              <div><span>Parte da {p.empresaNome}</span><b>{brl(x.parteEmpresaCentavos)}</b></div>
            </div>
          </div>
        ))}
      </div>

      <div className="panel mt">
        <h2><Icone nome="handshake" />Repasses a terceiros em {p.ano}</h2>
        {p.repasses.length === 0 ? <p className="vazio">Nenhum repasse neste ano.</p> : (
          <div className="scroll">
            <table style={{ minWidth: 720 }}>
              <thead><tr><th>Competência</th><th>Projeto</th><th>Para</th><th>Base</th><th className="r">Valor</th><th /></tr></thead>
              <tbody>
                {p.repasses.map((r) => (
                  <tr key={`${r.participante.id}-${r.competencia}`}>
                    <td>{nomeCompetencia(r.competencia)}</td>
                    <td><Chip cor={r.projeto.cor} icone={r.projeto.icone} nome={r.projeto.nome} /></td>
                    <td>{r.participante.nome}</td>
                    <td className="muted">{pct(r.participante.percentualBp)} do lucro de {brl(r.lucroProjetoCentavos)}</td>
                    <td className="r">{brl(r.valorPagoCentavos ?? r.valorCentavos)}
                      {r.valorPagoCentavos !== null && r.valorPagoCentavos !== r.valorCentavos && (
                        <small className="regra">valor atual: {brl(r.valorCentavos)}</small>
                      )}</td>
                    <td className="r" style={{ whiteSpace: "nowrap" }}>
                      <BotaoRepasse participanteId={r.participante.id} competencia={r.competencia} pagoEm={r.pagoEm} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ProjetoModal {...modal} empresaNome={p.empresaNome} onFechar={() => setModal({ aberto: false, item: null })} />
    </>
  );
}

type Part = { id?: string; nome: string; tipo: "empresa" | "terceiro"; pct: string };

function ProjetoModal({ aberto, item, empresaNome, onFechar }: { aberto: boolean; item: ProjetoDTO | null; empresaNome: string; onFechar: () => void }) {
  const { executar, erro, setErro, ocupado } = useAcao();
  const [f, setF] = useState({ nome: "", cor: CORES[0], icone: "laptop", inicio: competenciaAtual(), ativo: true });
  const [parts, setParts] = useState<Part[]>([]);

  useEffect(() => {
    if (!aberto) return;
    setErro(null);
    if (item) {
      setF({ nome: item.nome, cor: item.cor, icone: item.icone, inicio: item.inicio, ativo: item.ativo });
      setParts(item.participantes.map((x) => ({ id: x.id, nome: x.tipo === "empresa" ? empresaNome : x.nome, tipo: x.tipo, pct: String(x.percentualBp / 100).replace(".", ",") })));
    } else {
      setF({ nome: "", cor: CORES[0], icone: "laptop", inicio: competenciaAtual(), ativo: true });
      setParts([{ nome: empresaNome, tipo: "empresa", pct: "50" }, { nome: "", tipo: "terceiro", pct: "50" }]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, item]);

  const bp = (t: string) => Math.round(Number(t.replace(",", ".")) * 100) || 0;
  const soma = parts.reduce((s, x) => s + bp(x.pct), 0);
  const muda = (i: number, m: Partial<Part>) => setParts(parts.map((x, j) => (j === i ? { ...x, ...m } : x)));

  function salvar() {
    if (soma !== 10_000) return setErro("Os percentuais precisam somar 100%.");
    const corpo = { ...f, participantes: parts.map((x) => ({ id: x.id, nome: x.tipo === "empresa" ? empresaNome : x.nome, tipo: x.tipo, percentualBp: bp(x.pct) })) };
    executar(() => (item ? api(`/api/projetos/${item.id}`, "PATCH", corpo) : api("/api/projetos", "POST", corpo)), onFechar);
  }
  function excluir() {
    if (item && confirm(`Excluir o projeto ${item.nome}?`)) executar(() => api(`/api/projetos/${item.id}`, "DELETE"), onFechar);
  }

  return (
    <Modal titulo={item ? "Editar projeto" : "Novo projeto"} aberto={aberto} onFechar={onFechar}
      acoes={<>
        {item && <button className="btn danger" style={{ marginRight: "auto" }} onClick={excluir} disabled={ocupado}>Excluir</button>}
        <button className="btn" onClick={onFechar}>Cancelar</button>
        <button className="btn primary" onClick={salvar} disabled={ocupado || soma !== 10_000}>Salvar</button>
      </>}>
      <Campo rotulo="Nome"><input className="input" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} placeholder="Ex.: Sistema X" autoFocus /></Campo>
      <div className="two">
        <Campo rotulo="Início"><input className="input" type="month" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} /></Campo>
        <Campo rotulo="Situação">
          <select className="input" value={f.ativo ? "1" : "0"} onChange={(e) => setF({ ...f, ativo: e.target.value === "1" })}>
            <option value="1">Ativo</option><option value="0">Encerrado</option>
          </select>
        </Campo>
      </div>
      <Campo rotulo="Cor">
        <div className="swatches">
          {CORES.map((c) => <button key={c} type="button" className={`sw ${f.cor === c ? "on" : ""}`} style={{ "--c": c } as React.CSSProperties} onClick={() => setF({ ...f, cor: c })} aria-label={c} />)}
        </div>
      </Campo>
      <Campo rotulo="Ícone">
        <div className="icons">
          {ICONES_CATEGORIA.map((n) => <button key={n} type="button" className={f.icone === n ? "on" : ""} onClick={() => setF({ ...f, icone: n })} aria-label={n}><Icone nome={n} /></button>)}
        </div>
      </Campo>
      <Campo rotulo="Participantes">
        <div>
          {parts.map((x, i) => (
            <div className="prow" key={x.id ?? i}>
              <input className="input" value={x.nome} disabled={x.tipo === "empresa"} placeholder="Nome" onChange={(e) => muda(i, { nome: e.target.value })} />
              <select className="input" value={x.tipo} disabled>
                <option value="empresa">{empresaNome}</option><option value="terceiro">Terceiro</option>
              </select>
              <input className="input" inputMode="decimal" value={x.pct} onChange={(e) => muda(i, { pct: e.target.value })} aria-label="Percentual" />
              <button type="button" className="btn icon-btn" disabled={x.tipo === "empresa"} aria-label="Remover" onClick={() => setParts(parts.filter((_, j) => j !== i))}>
                <Icone nome="trash" size={15} />
              </button>
            </div>
          ))}
          <button type="button" className="btn sm" style={{ marginTop: 10 }} onClick={() => setParts([...parts, { nome: "", tipo: "terceiro", pct: "0" }])}>
            <Icone nome="plus" size={14} />Terceiro
          </button>
          <div className="soma"><span className="muted">Soma dos percentuais</span>
            {soma === 10_000 ? <b className="good">100% ✓</b> : <b className="bad">{pct(soma, 2)}: precisa somar 100%</b>}</div>
        </div>
      </Campo>
      <p className="note">
        A parte da {empresaNome} entra no faturamento da empresa e só depois é dividida entre os sócios, sempre pela divisão de lucros atual.
        Cada terceiro vira um repasse a pagar a cada mês com lucro no projeto.
      </p>
      {erro && <div className="erro-box">{erro}</div>}
    </Modal>
  );
}
