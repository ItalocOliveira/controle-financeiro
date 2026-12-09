import type { Metadata } from "next";
import { Chip, EscopoSeg } from "@/components/ui";
import { brl, MESES } from "@/lib/format";
import { lerFiltros, type SP } from "@/lib/params";
import { container } from "@/server/container";
import { GraficoAno, NavAno } from "./cliente";

export const metadata: Metadata = { title: "Ano" };

export default async function AnoPage({ searchParams }: { searchParams: SP }) {
  const { competencia, escopo, sp } = await lerFiltros(searchParams);
  const ano = Number(typeof sp.a === "string" && /^\d{4}$/.test(sp.a) ? sp.a : competencia.slice(0, 4));
  const r = await container.dashboard.ano({ ano, escopo });
  const mesesComGasto = r.meses.filter((m) => m.despesasCentavos > 0).length || 1;

  return (
    <>
      <div className="top">
        <h1>Visão anual</h1>
        <EscopoSeg escopo={escopo} />
        <NavAno ano={ano} />
      </div>
      <div className="grid kpis">
        <div className="kpi"><small>Recebido no ano</small><b className="good">{brl(r.totalRecebimentosCentavos)}</b></div>
        <div className="kpi"><small>Gasto no ano</small><b className="bad">{brl(r.totalDespesasCentavos)}</b></div>
        <div className="kpi"><small>Média mensal de gastos</small><b>{brl(Math.round(r.totalDespesasCentavos / mesesComGasto))}</b></div>
      </div>
      <div className="panel">
        <h2>Recebimentos × Despesas <span className="chip" style={{ "--c": "var(--good)" } as React.CSSProperties}>recebido</span><span className="chip" style={{ "--c": "var(--bad)" } as React.CSSProperties}>gasto</span></h2>
        <GraficoAno escopo={escopo} meses={r.meses.map((m, i) => ({ mes: MESES[i].slice(0, 3), recebido: m.recebimentosCentavos, gasto: m.despesasCentavos, competencia: m.competencia }))} />
      </div>
      <div className="panel" style={{ marginTop: 18 }}>
        <h2>Por categoria</h2>
        {r.porCategoria.length ? (
          <div className="scroll">
            <table style={{ minWidth: 980 }}>
              <thead><tr><th>Categoria</th>{MESES.map((m) => <th key={m} className="r">{m.slice(0, 3)}</th>)}<th className="r">Total</th></tr></thead>
              <tbody>
                {r.porCategoria.map((c) => (
                  <tr key={c.categoria.id}>
                    <td><Chip {...c.categoria} /></td>
                    {c.meses.map((v, i) => <td key={i} className="r">{v ? brl(v) : "—"}</td>)}
                    <td className="r"><b>{brl(c.totalCentavos)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="hint" style={{ textAlign: "left" }}>Sem despesas neste ano.</p>}
      </div>
    </>
  );
}
