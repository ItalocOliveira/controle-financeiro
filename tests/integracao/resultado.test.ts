import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/server/db/schema";
import { categoria, criarBanco, dtoLancamento, dtoRecorrencia, socios, usuario, type Banco } from "../helpers/banco";

let b: Banco;
let custos: string; // categoria de despesa da empresa

beforeAll(async () => { b = await criarBanco(); });
afterAll(() => b.fechar());
beforeEach(async () => {
  await b.limpar();
  custos = (await categoria(b, "empresa")).id;
  await socios(b);
});
afterEach(() => vi.useRealTimers());

const receita = (p: { valor: number; data?: string; projetoId?: string; status?: "pendente" | "pago" }) =>
  b.app.services.lancamento.criar(dtoLancamento({ tipo: "receita", escopo: "empresa", data: p.data ?? "2026-10-05", descricao: "Cliente", valorUnitCentavos: p.valor, projetoId: p.projetoId, status: p.status }));
const despesa = (p: { valor: number; data?: string; projetoId?: string; categoriaId?: string }) =>
  b.app.services.lancamento.criar(dtoLancamento({ escopo: "empresa", data: p.data ?? "2026-10-10", descricao: "Custo", valorUnitCentavos: p.valor, categoriaId: p.categoriaId ?? custos, projetoId: p.projetoId }));

describe("resultado da empresa no mês", () => {
  it("lucro = recebimentos − despesas; reserva é % do lucro; o resto é dividido entre os sócios", async () => {
    await receita({ valor: 100_000 });
    await despesa({ valor: 20_000 });
    const r = await b.app.services.resultado.mes("2026-10");
    expect(r).toMatchObject({ recebimentosCentavos: 100_000, despesasCentavos: 20_000, lucroCentavos: 80_000, reservaCentavos: 4_000, restoCentavos: 76_000 });
    expect(r.socios.map((s) => s.valorCentavos)).toEqual([39_520, 36_480]); // 52% / 48% do resto
  });

  it("mês sem movimento zera tudo, sem valores negativos para os sócios", async () => {
    await despesa({ valor: 30_000 }); // prejuízo
    const r = await b.app.services.resultado.mes("2026-10");
    expect(r.lucroCentavos).toBe(-30_000);
    expect(r.reservaCentavos).toBe(0);
    expect(r.socios.every((s) => s.valorCentavos === 0)).toBe(true);
  });

  it("separa o que ainda falta receber", async () => {
    await receita({ valor: 100_000, status: "pago" });
    await receita({ valor: 50_000, status: "pendente" });
    const r = await b.app.services.resultado.mes("2026-10");
    expect(r.recebimentosCentavos).toBe(150_000);
    expect(r.aReceberCentavos).toBe(50_000);
  });

  it("lançamentos pessoais não entram no resultado da empresa", async () => {
    const pessoal = (await categoria(b, "pessoal")).id;
    await b.app.services.lancamento.criar(dtoLancamento({ escopo: "pessoal", data: "2026-10-10", descricao: "Mercado", valorUnitCentavos: 50_000, categoriaId: pessoal }));
    expect((await b.app.services.resultado.mes("2026-10")).despesasCentavos).toBe(0);
  });

  it("lançamento da categoria de reserva não é despesa: soma na reserva", async () => {
    const reserva = (await categoria(b, "empresa", "Reserva", true)).id;
    await receita({ valor: 100_000 });
    await despesa({ valor: 6_000, categoriaId: reserva });
    const r = await b.app.services.resultado.mes("2026-10");
    expect(r.despesasCentavos).toBe(0);
    expect(r.lucroCentavos).toBe(100_000);
    expect(r.reservaCentavos).toBe(5_000 + 6_000); // % do lucro + lançado
  });

  it("antes de RESERVA_SOBRE_LUCRO_DESDE vale só o que foi lançado na categoria de reserva", async () => {
    await receita({ valor: 100_000, data: "2025-10-05" });
    const r = await b.app.services.resultado.mes("2025-10");
    expect(r.reservaRegra).toBe("lancamentos");
    expect(r.reservaCentavos).toBe(0);
  });
});

describe("impostos e projetos", () => {
  async function projetoComTerceiro() {
    const [p] = await b.db.insert(schema.projetos).values({ nome: "Projeto X", cor: "#7c9cff", icone: "briefcase", inicio: "2026-01" }).returning();
    await b.db.insert(schema.projetoParticipantes).values([
      { projetoId: p.id, nome: "Empresa", tipo: "empresa", percentualBp: 6_000, ordem: 0 },
      { projetoId: p.id, nome: "Terceiro", tipo: "terceiro", percentualBp: 4_000, ordem: 1 },
    ]);
    return p.id;
  }

  it("o terceiro recebe o seu % do lucro do projeto e a parte da empresa entra no faturamento", async () => {
    const projetoId = await projetoComTerceiro();
    await receita({ valor: 100_000, projetoId });
    await despesa({ valor: 10_000, projetoId }); // custo do projeto
    const r = await b.app.services.resultado.mes("2026-10");
    const proj = r.projetos[0];
    expect(proj).toMatchObject({ recebidoCentavos: 100_000, custosCentavos: 10_000, lucroCentavos: 90_000, repasseCentavos: 36_000, parteEmpresaCentavos: 54_000 });
    expect(r.repassesCentavos).toBe(36_000);
    expect(r.lucroCentavos).toBe(100_000 - 36_000 - 10_000);
  });

  it("projeto no prejuízo fica com a empresa: o terceiro não paga nem recebe", async () => {
    const projetoId = await projetoComTerceiro();
    await receita({ valor: 10_000, projetoId });
    await despesa({ valor: 30_000, projetoId });
    const proj = (await b.app.services.resultado.mes("2026-10")).projetos[0];
    expect(proj.lucroCentavos).toBe(-20_000);
    expect(proj.repasseCentavos).toBe(0);
    expect(proj.parteEmpresaCentavos).toBe(-20_000);
  });

  it("impostos (despesa em %) são rateados entre os projetos pelo que cada um recebeu", async () => {
    const projetoId = await projetoComTerceiro();
    await receita({ valor: 60_000, projetoId });
    await receita({ valor: 40_000 }); // operação própria
    await b.app.services.recorrencia.criar(dtoRecorrencia({ escopo: "empresa", categoriaId: custos, descricao: "Imposto", modo: "percentual", percentualBp: 1_000, dia: 20, inicio: "2026-10" }));
    await b.app.services.recorrencia.gerarAte("2026-10");
    const r = await b.app.services.resultado.mes("2026-10");
    expect(r.impostosCentavos).toBe(10_000);
    expect(r.projetos[0].impostosCentavos).toBe(6_000); // 60% do imposto
  });
});

describe("reserva em caixa", () => {
  it("saldo = entradas dos meses − saídas, e a saída não conta como despesa", async () => {
    await receita({ valor: 100_000, data: "2026-09-05" });
    await receita({ valor: 100_000, data: "2026-10-05" });
    await b.app.services.reserva.registrarSaida({ data: "2026-10-20", valorCentavos: 3_000, motivo: "Equipamento" });
    const r = await b.app.services.reserva.resumo("2026-10");
    expect(r.saldoCentavos).toBe(5_000 + 5_000 - 3_000);
    expect(r.saidasMesCentavos).toBe(3_000);
    expect((await b.app.services.resultado.mes("2026-10")).despesasCentavos).toBe(0);
  });
});

describe("pessoal: repasse do sócio e saldo acumulado", () => {
  async function comUsuario() {
    await b.limpar();
    custos = (await categoria(b, "empresa")).id;
    const u = await usuario(b);
    await socios(b, u.id);
    const pessoal = (await categoria(b, "pessoal")).id;
    return { u, pessoal };
  }

  it("a parte do sócio vinculado entra como repasse e o saldo é repasse + receitas − despesas", async () => {
    const { u, pessoal } = await comUsuario();
    await receita({ valor: 100_000, data: "2026-10-05" });
    await b.app.services.lancamento.criar(dtoLancamento({ escopo: "pessoal", data: "2026-10-12", descricao: "Mercado", valorUnitCentavos: 10_000, categoriaId: pessoal }));
    await b.app.services.lancamento.criar(dtoLancamento({ tipo: "receita", escopo: "pessoal", data: "2026-10-15", descricao: "Extra", valorUnitCentavos: 5_000 }));
    const p = await b.app.services.resultado.pessoal("2026-10", u.id);
    // lucro 100.000 − reserva 5.000 = 95.000; 52% = 49.400
    expect(p).toMatchObject({ repasseCentavos: 49_400, receitasCentavos: 5_000, despesasCentavos: 10_000, saldoMesCentavos: 44_400 });
  });

  it("meses fechados entram no acumulado fechado; o mês atual só no acumulado com previstos", async () => {
    const { u, pessoal } = await comUsuario();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-15T12:00:00"));
    await receita({ valor: 100_000, data: "2026-10-05" });
    await b.app.services.lancamento.criar(dtoLancamento({ escopo: "pessoal", data: "2026-12-12", descricao: "Compra", valorUnitCentavos: 10_000, categoriaId: pessoal }));
    const p = await b.app.services.resultado.pessoal("2026-12", u.id);
    expect(p.previsto).toBe(true);
    expect(p.acumuladoFechadoCentavos).toBe(49_400); // só outubro (novembro = 0)
    expect(p.acumuladoComPrevistoCentavos).toBe(49_400 - 10_000);
  });

  it("compra antiga cobrada em dezembro pesa em dezembro, não no mês em que foi feita", async () => {
    const { u, pessoal } = await comUsuario();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-15T12:00:00"));
    await b.app.services.lancamento.criar(dtoLancamento({ escopo: "pessoal", data: "2026-09-08", competencia: "2026-12", descricao: "Portão", valorUnitCentavos: 14_000, categoriaId: pessoal }));
    const p = await b.app.services.resultado.pessoal("2026-12", u.id);
    expect(p.despesasCentavos).toBe(14_000);
    expect(p.acumuladoFechadoCentavos).toBe(0); // setembro, outubro e novembro não têm essa despesa
  });
});
