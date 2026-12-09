/** Formatação para a UI (valores chegam em centavos e pontos-base). */
export const MESES = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];

export const brl = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const pct = (bp: number, casas = 0) => `${(bp / 100).toFixed(casas).replace(".", ",")}%`;

export const dataBR = (iso: string) => iso.split("-").reverse().join("/");

export const nomeCompetencia = (c: string) => `${MESES[Number(c.slice(5, 7)) - 1]} ${c.slice(0, 4)}`;

export function competenciaAtual() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function somarMes(c: string, n: number) {
  const d = new Date(Number(c.slice(0, 4)), Number(c.slice(5, 7)) - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** "1.234,56" | "1234.56" | "R$ 10" → centavos */
export function paraCentavos(texto: string): number | null {
  const limpo = texto.replace(/[^\d,.-]/g, "");
  if (!limpo) return null;
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const n = Number(normal);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

export const centavosParaTexto = (c: number) => (c / 100).toFixed(2).replace(".", ",");
