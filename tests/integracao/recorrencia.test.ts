import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { categoria, criarBanco, dtoLancamento, dtoRecorrencia, todasRecorrencias, todosLancamentos, type Banco } from "../helpers/banco";

let b: Banco;
let cat: string;

beforeAll(async () => { b = await criarBanco(); });
afterAll(() => b.fechar());
beforeEach(async () => {
  await b.limpar();
  cat = (await categoria(b, "pessoal")).id;
});

const rec = (p: Partial<Parameters<typeof dtoRecorrencia>[0]> = {}) =>
  b.app.services.recorrencia.criar(dtoRecorrencia({ escopo: "pessoal", categoriaId: cat, descricao: "Assinatura", valorCentavos: 1990, dia: 6, inicio: "2026-10", ...p }));
const gerar = (ate: string) => b.app.services.recorrencia.gerarAte(ate);
const por = async () => (await todosLancamentos(b)).sort((x, y) => x.competencia.localeCompare(y.competencia));

describe("geração mensal", () => {
  it("gera um lançamento por mês, do início até a competência pedida", async () => {
    await rec();
    await gerar("2026-12");
    expect((await por()).map((l) => [l.competencia, l.data, l.totalCentavos])).toEqual([
      ["2026-10", "2026-10-06", 1990],
      ["2026-11", "2026-11-06", 1990],
      ["2026-12", "2026-12-06", 1990],
    ]);
  });

  it("não duplica ao gerar de novo (nem em paralelo)", async () => {
    await rec();
    await Promise.all([gerar("2026-12"), gerar("2026-12"), gerar("2026-11")]);
    await gerar("2026-12");
    expect(await por()).toHaveLength(3);
  });

  it("não gera antes do início", async () => {
    await rec({ inicio: "2026-12" });
    await gerar("2026-11");
    expect(await por()).toHaveLength(0);
  });

  it("para no fim da recorrência", async () => {
    await rec({ fim: "2026-11" });
    await gerar("2027-03");
    expect((await por()).map((l) => l.competencia)).toEqual(["2026-10", "2026-11"]);
  });

  it("recorrência pausada não gera", async () => {
    await rec({ ativa: false });
    await gerar("2026-12");
    expect(await por()).toHaveLength(0);
  });

  it("dia 31 cai no último dia dos meses curtos", async () => {
    await rec({ dia: 31, inicio: "2027-01" });
    await gerar("2027-02");
    expect((await por()).map((l) => l.data)).toEqual(["2027-01-31", "2027-02-28"]);
  });
});

describe("parcelas", () => {
  it("numera as parcelas na descrição", async () => {
    await rec({ descricao: "Curso", parcelas: 3, inicio: "2026-10" });
    await gerar("2026-12");
    expect((await por()).map((l) => l.descricao)).toEqual(["Curso (1/3)", "Curso (2/3)", "Curso (3/3)"]);
  });

  it("começa em uma parcela adiante (compra em andamento: 4 de 5)", async () => {
    await rec({ descricao: "Portão", parcelas: 5, parcelaInicial: 4, inicio: "2026-12" });
    await gerar("2027-03");
    expect((await por()).map((l) => [l.competencia, l.descricao])).toEqual([
      ["2026-12", "Portão (4/5)"],
      ["2027-01", "Portão (5/5)"],
    ]);
  });

  it("não gera além da última parcela", async () => {
    await rec({ parcelas: 2, inicio: "2026-10" });
    await gerar("2027-06");
    expect(await por()).toHaveLength(2);
  });
});

describe("exclusão da recorrência no fim das parcelas", () => {
  it("fica enquanto o mês da última parcela está aberto", async () => {
    await rec({ parcelas: 3, inicio: "2026-10" });
    await gerar("2026-12");
    expect(await todasRecorrencias(b)).toHaveLength(1);
  });

  it("é excluída depois da última parcela e os lançamentos continuam", async () => {
    await rec({ parcelas: 3, inicio: "2026-10" });
    await gerar("2027-01");
    expect(await todasRecorrencias(b)).toHaveLength(0);
    const l = await por();
    expect(l).toHaveLength(3);
    expect(l.every((x) => x.recorrenciaId === null)).toBe(true);
  });

  it("não exclui recorrência sem parcelas, por mais que o tempo passe", async () => {
    await rec();
    await gerar("2030-01");
    expect(await todasRecorrencias(b)).toHaveLength(1);
  });

  it("a última parcela já existe quando a recorrência some (compra de 4 de 5)", async () => {
    await rec({ descricao: "Portão", parcelas: 5, parcelaInicial: 4, inicio: "2026-12" });
    await gerar("2027-02");
    expect(await todasRecorrencias(b)).toHaveLength(0);
    expect((await por()).map((l) => l.descricao)).toEqual(["Portão (4/5)", "Portão (5/5)"]);
  });
});

describe("valor em percentual dos recebimentos", () => {
  it("calcula sobre os recebimentos do mês e recalcula quando eles mudam", async () => {
    const receita = await b.app.services.lancamento.criar(dtoLancamento({ tipo: "receita", escopo: "empresa", data: "2026-11-05", descricao: "Cliente", valorUnitCentavos: 100_000 }));
    const catEmpresa = (await categoria(b, "empresa")).id;
    await b.app.services.recorrencia.criar(dtoRecorrencia({ escopo: "empresa", categoriaId: catEmpresa, descricao: "Imposto", modo: "percentual", percentualBp: 1000, dia: 20, inicio: "2026-11" }));
    await gerar("2026-11");
    const imposto = async () => (await todosLancamentos(b)).find((l) => l.descricao === "Imposto")!;
    expect((await imposto()).totalCentavos).toBe(10_000);

    await b.app.services.lancamento.atualizar(receita.id, { valorUnitCentavos: 200_000 });
    await gerar("2026-11");
    expect((await imposto()).totalCentavos).toBe(20_000);
  });
});
