"use client";

import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { brl } from "@/lib/format";

export function Donut({ dados }: { dados: { nome: string; cor: string; valor: number }[] }) {
  return (
    <div className="donut-box">
      <ResponsiveContainer>
        <PieChart>
          <Pie data={dados} dataKey="valor" nameKey="nome" innerRadius="66%" outerRadius="100%" stroke="none" isAnimationActive={false}>
            {dados.map((d) => <Cell key={d.nome} fill={d.cor} />)}
          </Pie>
          <Tooltip formatter={(v) => brl(Number(v))} contentStyle={{ background: "#1e222b", border: "1px solid #2a2f3a", borderRadius: 10 }} itemStyle={{ color: "#e8eaef" }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BarrasAno({ dados, onMes }: { dados: { mes: string; recebido: number; gasto: number; competencia: string }[]; onMes?: (c: string) => void }) {
  return (
    <div className="chart-box">
      <ResponsiveContainer>
        <BarChart data={dados} barGap={3} onClick={(e) => { const i = Number(e?.activeIndex); if (onMes && !Number.isNaN(i)) onMes(dados[i].competencia); }}>
          <XAxis dataKey="mes" tickLine={false} axisLine={false} tick={{ fill: "#8b92a1", fontSize: 11 }} />
          <Tooltip cursor={{ fill: "#ffffff0a" }} formatter={(v) => brl(Number(v))} contentStyle={{ background: "#1e222b", border: "1px solid #2a2f3a", borderRadius: 10 }} />
          <Bar dataKey="recebido" name="Recebido" fill="#3ecf8e" radius={[4, 4, 0, 0]} maxBarSize={16} />
          <Bar dataKey="gasto" name="Gasto" fill="#ff6b6b" radius={[4, 4, 0, 0]} maxBarSize={16} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
