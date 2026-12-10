import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ConflictError, NotFoundError } from "@/server/lib/errors";
import { categoria, criarBanco, dtoLancamento, todasRecorrencias, todosLancamentos, type Banco } from "../helpers/banco";

let b: Banco;
let cat: string;
let cartao: string;

beforeAll(async () => { b = await criarBanco(); });
afterAll(() => b.fechar());
beforeEach(async () => {
  await b.limpar();
  cat = (await categoria(b, "pessoal")).id;
  cartao = (await b.app.services.cartao.criar({ nome: "Cartão", diaFechamento: 10 })).id;
});

const criar = (p: Parameters<typeof dtoLancamento>[0]) => b.app.services.lancamento.criar(dtoLancamento(p));
const base = () => ({ escopo: "pessoal" as const, categoriaId: cat, descricao: "Compra", valorUnitCentavos: 1000 });

describe("competência do lançamento", () => {
  it("sem cartão é o mês da data", async () => {
    expect((await criar({ ...base(), data: "2026-11-25" })).competencia).toBe("2026-11");
  });

  it("com cartão segue o fechamento da fatura", async () => {
    expect((await criar({ ...base(), data: "2026-11-10", cartaoId: cartao })).competencia).toBe("2026-11");
    expect((await criar({ ...base(), data: "2026-11-11", cartaoId: cartao })).competencia).toBe("2026-12");
    expect((await criar({ ...base(), data: "2026-12-31", cartaoId: cartao })).competencia).toBe("2027-01");
  });

  it("a competência informada vence a data e o cartão (compra antiga cobrada agora)", async () => {
    const l = await criar({ ...base(), data: "2026-09-08", competencia: "2026-12", cartaoId: cartao });
    expect(l.data).toBe("2026-09-08");
    expect(l.competencia).toBe("2026-12");
  });

  it("editar só a data não move o lançamento de mês", async () => {
    const l = await criar({ ...base(), data: "2026-09-08", competencia: "2026-12" });
    const depois = await b.app.services.lancamento.atualizar(l.id, { data: "2026-09-09" });
    expect(depois.data).toBe("2026-09-09");
    expect(depois.competencia).toBe("2026-12");
  });

  it("a competência muda quando é informada na edição", async () => {
    const l = await criar({ ...base(), data: "2026-09-08" });
    expect((await b.app.services.lancamento.atualizar(l.id, { competencia: "2026-12" })).competencia).toBe("2026-12");
  });

  it("aparece na listagem do mês de cobrança, não do mês da compra", async () => {
    await criar({ ...base(), data: "2026-09-08", competencia: "2026-12" });
    expect(await b.app.services.lancamento.listarDoMes("2026-09", "pessoal")).toHaveLength(0);
    expect(await b.app.services.lancamento.listarDoMes("2026-12", "pessoal")).toHaveLength(1);
  });
});

describe("validações do serviço", () => {
  it("cartão inexistente", async () => {
    const id = "5f3c1f0e-1b7e-4c58-9a2d-3d6b2f1e9a10";
    await expect(criar({ ...base(), data: "2026-12-01", cartaoId: id })).rejects.toBeInstanceOf(NotFoundError);
  });
  it("categoria inexistente", async () => {
    const id = "5f3c1f0e-1b7e-4c58-9a2d-3d6b2f1e9a10";
    await expect(criar({ ...base(), data: "2026-12-01", categoriaId: id })).rejects.toBeInstanceOf(NotFoundError);
  });
  it("calcula o total por quantidade × valor unitário", async () => {
    const l = await criar({ ...base(), data: "2026-12-01", quantidade: 2, valorUnitCentavos: 190 });
    expect(l.totalCentavos).toBe(380);
  });
  it("lançamento pessoal ignora projeto", async () => {
    const l = await criar({ ...base(), data: "2026-12-01" });
    expect(l.projetoId).toBeNull();
  });
});

describe("repetição ao criar", () => {
  it("mensal cria uma recorrência sem fim e liga o lançamento a ela", async () => {
    const l = await criar({ ...base(), data: "2026-12-08", repeticao: "mensal" });
    const [r] = await todasRecorrencias(b);
    expect(l.recorrente).toBe(true);
    expect(r).toMatchObject({ dia: 8, inicio: "2026-12", parcelas: null, parcelaInicial: 1 });
  });

  it("parcelado: o lançamento é a parcela atual e a recorrência guarda o restante", async () => {
    const l = await criar({ ...base(), descricao: "Portão", data: "2026-09-08", competencia: "2026-12", repeticao: "parcelado", parcelas: 5, parcelaAtual: 4 });
    const [r] = await todasRecorrencias(b);
    expect(l.descricao).toBe("Portão (4/5)");
    expect(r).toMatchObject({ descricao: "Portão", parcelas: 5, parcelaInicial: 4, inicio: "2026-12", dia: 8 });
  });

  it("a última parcela não cria recorrência", async () => {
    const l = await criar({ ...base(), descricao: "Portão", data: "2026-12-08", repeticao: "parcelado", parcelas: 5, parcelaAtual: 5 });
    expect(l.descricao).toBe("Portão (5/5)");
    expect(l.recorrente).toBe(false);
    expect(await todasRecorrencias(b)).toHaveLength(0);
  });

  it("a recorrência herda o cartão e o lançamento gerado também", async () => {
    await criar({ ...base(), data: "2026-12-08", cartaoId: cartao, repeticao: "parcelado", parcelas: 3, parcelaAtual: 1 });
    await b.app.services.recorrencia.gerarAte("2027-01");
    const todos = await todosLancamentos(b);
    expect(todos).toHaveLength(2);
    expect(todos.every((x) => x.cartaoId === cartao)).toBe(true);
  });
});

describe("lançamentos gerados por recorrência", () => {
  it("excluir um deles não deixa a recorrência gerá-lo de novo", async () => {
    await criar({ ...base(), data: "2026-10-05", repeticao: "mensal" });
    await b.app.services.recorrencia.gerarAte("2026-12");
    const nov = (await todosLancamentos(b)).find((x) => x.competencia === "2026-11")!;
    await b.app.services.lancamento.excluir(nov.id);
    await b.app.services.recorrencia.gerarAte("2026-12");
    expect((await todosLancamentos(b)).map((x) => x.competencia).sort()).toEqual(["2026-10", "2026-12"]);
  });

  it("editar um gerado o marca como editado à mão", async () => {
    await criar({ ...base(), data: "2026-10-05", repeticao: "mensal" });
    await b.app.services.recorrencia.gerarAte("2026-11");
    const nov = (await todosLancamentos(b)).find((x) => x.competencia === "2026-11")!;
    await b.app.services.lancamento.atualizar(nov.id, { valorUnitCentavos: 2000 });
    expect((await todosLancamentos(b)).find((x) => x.id === nov.id)).toMatchObject({ editadoManualmente: true, totalCentavos: 2000 });
  });
});

describe("cartões", () => {
  it("nome repetido é conflito", async () => {
    await expect(b.app.services.cartao.criar({ nome: "Cartão", diaFechamento: 5 })).rejects.toBeInstanceOf(ConflictError);
  });
  it("excluir o cartão mantém os lançamentos, sem o vínculo", async () => {
    const l = await criar({ ...base(), data: "2026-12-01", cartaoId: cartao });
    await b.app.services.cartao.excluir(cartao);
    const [depois] = await todosLancamentos(b);
    expect(depois.id).toBe(l.id);
    expect(depois.cartaoId).toBeNull();
  });
});

describe("categorias", () => {
  it("não exclui categoria que tem lançamentos", async () => {
    await criar({ ...base(), data: "2026-12-01" });
    await expect(b.app.services.categoria.excluir(cat)).rejects.toBeInstanceOf(ConflictError);
  });
});
