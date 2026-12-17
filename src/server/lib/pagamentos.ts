import type { PagamentosMesDTO } from "../dto/dashboard.dto";

interface ContaParaPagar {
  id: string;
  descricao: string;
  data: string;
  totalCentavos: number;
  status: "pendente" | "pago";
  cartaoId?: string | null;
}

/** fatura de um cartão no mês: o que está nele vira uma conta só, que vence no dia da fatura */
export interface FaturaDoMes {
  nome: string;
  vencimento: string;
}

interface Pagavel {
  id: string;
  descricao: string;
  data: string;
  totalCentavos: number;
}

/**
 * O que falta pagar no mês: soma das despesas pendentes e a próxima conta.
 * As compras pendentes de um mesmo cartão contam como uma conta só (a fatura), com o vencimento dela.
 * A próxima é a pendente de data mais próxima de hoje (a futura mais perto; se só restam vencidas, a mais antiga delas).
 */
export function resumirPagamentos(despesas: ContaParaPagar[], hoje: string, faturas: Map<string, FaturaDoMes> = new Map()): PagamentosMesDTO {
  const soma = (l: { totalCentavos: number }[]) => l.reduce((s, d) => s + d.totalCentavos, 0);
  const pendentes = despesas.filter((d) => d.status === "pendente");

  const contas: Pagavel[] = pendentes.filter((d) => !d.cartaoId || !faturas.has(d.cartaoId));
  const porCartao = new Map<string, ContaParaPagar[]>();
  for (const d of pendentes) {
    if (d.cartaoId && faturas.has(d.cartaoId)) porCartao.set(d.cartaoId, [...(porCartao.get(d.cartaoId) ?? []), d]);
  }
  for (const [cartaoId, compras] of porCartao) {
    const f = faturas.get(cartaoId)!;
    contas.push({ id: `fatura:${cartaoId}`, descricao: `Fatura ${f.nome}`, data: f.vencimento, totalCentavos: soma(compras) });
  }
  contas.sort((a, b) => a.data.localeCompare(b.data));

  const alvo = contas.find((c) => c.data >= hoje) ?? contas[0];
  return {
    pagoCentavos: soma(despesas.filter((d) => d.status === "pago")),
    faltaPagarCentavos: soma(pendentes),
    quantidadePendentes: contas.length,
    proxima: alvo ? { ...alvo, atrasada: alvo.data < hoje } : null,
  };
}
