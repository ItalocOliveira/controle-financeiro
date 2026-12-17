/** Competência = mês de referência no formato YYYY-MM. */
export type Competencia = string;

export const COMPETENCIA_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function competenciaDe(d: Date = new Date()): Competencia {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function partes(c: Competencia) {
  const [a, m] = c.split("-").map(Number);
  return { ano: a, mes: m };
}

export function somarMeses(c: Competencia, n: number): Competencia {
  const { ano, mes } = partes(c);
  return competenciaDe(new Date(ano, mes - 1 + n, 1));
}

/** número de meses de a até b (b - a) */
export function diferencaMeses(a: Competencia, b: Competencia) {
  const pa = partes(a), pb = partes(b);
  return (pb.ano - pa.ano) * 12 + (pb.mes - pa.mes);
}

export function ultimoDia(c: Competencia) {
  const { ano, mes } = partes(c);
  return new Date(ano, mes, 0).getDate();
}

/** data ISO (YYYY-MM-DD) do dia informado dentro da competência (limitado ao último dia do mês) */
export function dataNaCompetencia(c: Competencia, dia: number) {
  return `${c}-${String(Math.min(dia, ultimoDia(c))).padStart(2, "0")}`;
}

/**
 * Competência (fatura) de uma compra: até o dia de fechamento do cartão vale o mês da data;
 * depois do fechamento, o mês seguinte. Sem cartão, é sempre o mês da data.
 */
export function competenciaDaCompra(data: string, diaFechamento?: number | null): Competencia {
  const c = data.slice(0, 7);
  return diaFechamento && Number(data.slice(8, 10)) > diaFechamento ? somarMeses(c, 1) : c;
}

/**
 * Vencimento da fatura de uma competência. A fatura de um mês é a que fecha nele; se o vencimento cai antes do
 * fechamento (fecha dia 25, vence dia 5), ele é no mês seguinte. Sem dia de vencimento, vale o do fechamento.
 */
export function dataVencimento(c: Competencia, diaFechamento: number, diaVencimento?: number | null): string {
  if (!diaVencimento) return dataNaCompetencia(c, diaFechamento);
  return dataNaCompetencia(diaVencimento >= diaFechamento ? c : somarMeses(c, 1), diaVencimento);
}

export function hojeISO(d: Date = new Date()) {
  return `${competenciaDe(d)}-${String(d.getDate()).padStart(2, "0")}`;
}

export function diasEntre(deISO: string, ateISO: string) {
  const a = Date.UTC(+deISO.slice(0, 4), +deISO.slice(5, 7) - 1, +deISO.slice(8, 10));
  const b = Date.UTC(+ateISO.slice(0, 4), +ateISO.slice(5, 7) - 1, +ateISO.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

export function mesesDoAno(ano: number): Competencia[] {
  return Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, "0")}`);
}
