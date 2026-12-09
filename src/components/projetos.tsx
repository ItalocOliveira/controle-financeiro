"use client";

import { brl, dataBR, hojeISO, pct } from "@/lib/format";
import type { ProjetoDTO } from "@/server/dto/projeto.dto";
import type { ProjetoMesDTO } from "@/server/dto/resultado.dto";
import { api } from "./api";
import { Icone } from "./icone";
import { Campo, useAcao } from "./ui";

const COR_EMPRESA = "#7c9cff";

/** marcar/desfazer o pagamento do repasse de um terceiro numa competência */
export function BotaoRepasse({ participanteId, competencia, pagoEm }: { participanteId: string; competencia: string; pagoEm: string | null }) {
  const { executar, ocupado, erro } = useAcao();
  return (
    <>
      {pagoEm ? <span className="tag on">pago em {dataBR(pagoEm)}</span> : <span className="tag warn">a pagar</span>}
      <button
        className={`btn sm ${pagoEm ? "" : "good"}`}
        disabled={ocupado}
        onClick={() =>
          executar(() => api("/api/projetos/repasses", pagoEm ? "DELETE" : "POST", { participanteId, competencia, pagoEm: hojeISO() }))
        }
      >
        {pagoEm ? "Desfazer" : "Marcar como pago"}
      </button>
      {erro && <span className="erro">{erro}</span>}
    </>
  );
}

/** card do projeto no mês: recebido − impostos − custos = lucro, e a parte de cada participante */
export function ProjetoMesCard({ p, competencia, empresaNome, socios }: {
  p: ProjetoMesDTO; competencia: string; empresaNome: string; socios: string;
}) {
  return (
    <div className="proj" style={{ "--c": p.projeto.cor } as React.CSSProperties}>
      <header>
        <div className="ic"><Icone nome={p.projeto.icone} size={17} /></div>
        <div>
          <h3>{p.projeto.nome}</h3>
          <small>{p.participantes.map((x) => `${x.nome} ${pct(x.percentualBp)}`).join(" · ")}</small>
        </div>
      </header>
      <div className="split">
        {p.participantes.map((x) => <i key={x.id} style={{ "--c": x.tipo === "empresa" ? COR_EMPRESA : "#ffb454", flex: x.percentualBp } as React.CSSProperties} />)}
      </div>
      <div className="flow">
        <div><span>Recebido</span><b>{brl(p.recebidoCentavos)}</b></div>
        <div><span>− Impostos</span><b>{brl(p.impostosCentavos)}</b></div>
        <div><span>− Custos do projeto</span><b>{brl(p.custosCentavos)}</b></div>
        <div className="tot"><span>= Lucro do projeto</span><b className={p.lucroCentavos < 0 ? "bad" : ""}>{brl(p.lucroCentavos)}</b></div>
      </div>
      <div className="parts">
        {p.participantes.map((x) =>
          x.tipo === "terceiro" ? (
            <div className="part" key={x.id} style={{ "--c": "#ffb454" } as React.CSSProperties}>
              <span className="dot" /><span className="nome">{x.nome}</span><span className="tag">terceiro · {pct(x.percentualBp)}</span>
              <span className="val">{brl(x.valorCentavos)}</span>
              {x.valorCentavos > 0 && <div className="det"><BotaoRepasse participanteId={x.id} competencia={competencia} pagoEm={x.pagoEm} /></div>}
            </div>
          ) : (
            <div className="part" key={x.id} style={{ "--c": COR_EMPRESA } as React.CSSProperties}>
              <span className="dot" /><span className="nome">{empresaNome}</span><span className="tag">{pct(x.percentualBp)}</span>
              <span className="val">{brl(x.valorCentavos)}</span>
              <div className="det">
                Entra no faturamento da {empresaNome}; depois de todas as despesas, a reserva sai do lucro e o resto é dividido entre os sócios ({socios}).
              </div>
            </div>
          ),
        )}
      </div>
    </div>
  );
}

/** seletor de projeto (vazio = operação própria) */
export function CampoProjeto({ projetos, valor, onChange, empresaNome }: {
  projetos: ProjetoDTO[]; valor: string; onChange: (v: string) => void; empresaNome?: string;
}) {
  const lista = projetos.filter((p) => p.ativo || p.id === valor);
  if (!lista.length) return null;
  return (
    <Campo rotulo="Projeto">
      <select className="input" value={valor} onChange={(e) => onChange(e.target.value)}>
        <option value="">{empresaNome ?? "Empresa"} (operação própria)</option>
        {lista.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nome}: {p.participantes.map((x) => `${x.tipo === "empresa" ? empresaNome ?? "Empresa" : x.nome} ${pct(x.percentualBp)}`).join(" · ")}
          </option>
        ))}
      </select>
    </Campo>
  );
}
