import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { categoria, criarBanco, dtoLancamento, type Banco } from "../helpers/banco";

let b: Banco;
let cat: string;

beforeAll(async () => { b = await criarBanco(); });
afterAll(() => b.fechar());
beforeEach(async () => {
  await b.limpar();
  cat = (await categoria(b, "pessoal")).id;
});

const criar = (p: Partial<Parameters<typeof dtoLancamento>[0]> & { data: string; valorUnitCentavos: number }) =>
  b.app.services.lancamento.criar(dtoLancamento({ escopo: "pessoal", categoriaId: cat, descricao: "Conta", ...p }));

describe("resumo do mês: contas e pagamentos", () => {
  it("lista despesas e receitas por data e separa o pago do que falta pagar", async () => {
    await criar({ descricao: "Aluguel", data: "2026-12-05", valorUnitCentavos: 100_000 });
    await criar({ descricao: "Internet", data: "2026-12-20", valorUnitCentavos: 12_000, status: "pendente" });
    await criar({ descricao: "Freela", tipo: "receita", categoriaId: undefined, data: "2026-12-12", valorUnitCentavos: 50_000 });
    const r = await b.app.services.dashboard.mes("2026-12", "pessoal", undefined, "2026-12-10");
    expect(r.contas.map((c) => c.descricao)).toEqual(["Aluguel", "Freela", "Internet"]);
    expect(r.pagamentos).toMatchObject({ pagoCentavos: 100_000, faltaPagarCentavos: 12_000, quantidadePendentes: 1 });
    expect(r.pagamentos.proxima).toMatchObject({ descricao: "Internet", atrasada: false });
  });

  it("não mistura o outro escopo nem outro mês", async () => {
    await criar({ descricao: "Do mês", data: "2026-12-05", valorUnitCentavos: 1_000 });
    await criar({ descricao: "Outro mês", data: "2026-11-05", valorUnitCentavos: 1_000 });
    const empresa = (await categoria(b, "empresa")).id;
    await b.app.services.lancamento.criar(dtoLancamento({ escopo: "empresa", categoriaId: empresa, descricao: "Da empresa", data: "2026-12-05", valorUnitCentavos: 1_000 }));
    const r = await b.app.services.dashboard.mes("2026-12", "pessoal", undefined, "2026-12-10");
    expect(r.contas.map((c) => c.descricao)).toEqual(["Do mês"]);
  });

  it("a reserva não entra nas contas", async () => {
    const reserva = (await categoria(b, "empresa", "Reserva", true)).id;
    await b.app.services.lancamento.criar(dtoLancamento({ escopo: "empresa", categoriaId: reserva, descricao: "Reserva", data: "2026-12-05", valorUnitCentavos: 5_000 }));
    expect((await b.app.services.dashboard.mes("2026-12", "empresa", undefined, "2026-12-10")).contas).toHaveLength(0);
  });
});

describe("marcar como pago", () => {
  it("grava o dia ao pagar e apaga ao voltar para pendente", async () => {
    const l = await criar({ data: "2026-12-05", valorUnitCentavos: 1_000, status: "pendente" });
    expect(l.pagoEm).toBeNull();
    const pago = await b.app.services.lancamento.atualizar(l.id, { status: "pago" });
    expect(pago.status).toBe("pago");
    expect(pago.pagoEm).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const volta = await b.app.services.lancamento.atualizar(l.id, { status: "pendente" });
    expect(volta.pagoEm).toBeNull();
  });

  it("editar outro campo não mexe no pagamento", async () => {
    const l = await criar({ data: "2026-12-05", valorUnitCentavos: 1_000, status: "pendente" });
    const depois = await b.app.services.lancamento.atualizar(l.id, { descricao: "Novo nome" });
    expect(depois.status).toBe("pendente");
    expect(depois.pagoEm).toBeNull();
  });
});

describe("faturas no resumo do mês", () => {
  it("as compras pendentes do cartão viram uma conta só, que vence no dia da fatura", async () => {
    const cartao = await b.app.services.cartao.criar({ nome: "Cartão", diaFechamento: 3, diaVencimento: 10 });
    await criar({ descricao: "Compra 1", data: "2026-12-02", valorUnitCentavos: 10_000, cartaoId: cartao.id, status: "pendente" });
    await criar({ descricao: "Compra 2", data: "2026-12-03", valorUnitCentavos: 5_000, cartaoId: cartao.id, status: "pendente" });
    const r = await b.app.services.dashboard.mes("2026-12", "pessoal", undefined, "2026-12-05");
    expect(r.pagamentos.faltaPagarCentavos).toBe(15_000);
    expect(r.pagamentos.quantidadePendentes).toBe(1);
    expect(r.pagamentos.proxima).toMatchObject({ descricao: "Fatura Cartão", data: "2026-12-10", totalCentavos: 15_000 });
  });

  it("o cartão guarda o dia de vencimento (opcional)", async () => {
    const sem = await b.app.services.cartao.criar({ nome: "Sem venc.", diaFechamento: 10 });
    expect(sem.diaVencimento).toBeNull();
    const com = await b.app.services.cartao.atualizar(sem.id, { diaVencimento: 17 });
    expect(com.diaVencimento).toBe(17);
  });
});
