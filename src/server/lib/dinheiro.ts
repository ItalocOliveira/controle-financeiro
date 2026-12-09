/** Utilitários de dinheiro. No servidor tudo é centavos (inteiro). */
export const reaisParaCentavos = (v: number) => Math.round(v * 100);
export const centavosParaReais = (c: number) => c / 100;

export function formatarBRL(centavos: number) {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** aplica pontos-base (600 = 6%) sobre um valor em centavos */
export const aplicarPercentual = (centavos: number, bp: number) => Math.round((centavos * bp) / 10_000);
