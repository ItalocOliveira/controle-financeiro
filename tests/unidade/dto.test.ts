import { describe, expect, it } from "vitest";
import { criarCartaoSchema } from "@/server/dto/cartao.dto";
import { atualizarLancamentoSchema, criarLancamentoSchema } from "@/server/dto/lancamento.dto";
import { criarRecorrenciaSchema } from "@/server/dto/recorrencia.dto";

const id = "5f3c1f0e-1b7e-4c58-9a2d-3d6b2f1e9a10";
const base = { escopo: "pessoal", data: "2026-12-08", descricao: "Portão", valorUnitCentavos: 14_000, categoriaId: id };

const erroEm = (r: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }, campo: string) =>
  !r.success && !!r.error?.issues.some((i) => i.path.includes(campo));

describe("criarLancamentoSchema", () => {
  it("aplica os padrões: despesa, quantidade 1, sem repetição", () => {
    const r = criarLancamentoSchema.parse(base);
    expect(r).toMatchObject({ tipo: "despesa", quantidade: 1, repeticao: "nenhuma", parcelaAtual: 1 });
    expect(r.competencia).toBeUndefined();
  });
  it("despesa exige categoria; recebimento não", () => {
    expect(erroEm(criarLancamentoSchema.safeParse({ ...base, categoriaId: undefined }), "categoriaId")).toBe(true);
    expect(criarLancamentoSchema.safeParse({ ...base, tipo: "receita", categoriaId: undefined }).success).toBe(true);
  });
  it("parcelado exige o total de parcelas", () => {
    expect(erroEm(criarLancamentoSchema.safeParse({ ...base, repeticao: "parcelado" }), "parcelas")).toBe(true);
    expect(criarLancamentoSchema.safeParse({ ...base, repeticao: "parcelado", parcelas: 5, parcelaAtual: 4 }).success).toBe(true);
  });
  it("a parcela atual não passa do total e há no mínimo 2 parcelas", () => {
    expect(erroEm(criarLancamentoSchema.safeParse({ ...base, repeticao: "parcelado", parcelas: 3, parcelaAtual: 4 }), "parcelaAtual")).toBe(true);
    expect(erroEm(criarLancamentoSchema.safeParse({ ...base, repeticao: "parcelado", parcelas: 1 }), "parcelas")).toBe(true);
  });
  it("recusa data, competência e valor inválidos", () => {
    expect(criarLancamentoSchema.safeParse({ ...base, data: "08/12/2026" }).success).toBe(false);
    expect(criarLancamentoSchema.safeParse({ ...base, competencia: "2026-13" }).success).toBe(false);
    expect(criarLancamentoSchema.safeParse({ ...base, valorUnitCentavos: 10.5 }).success).toBe(false);
    expect(criarLancamentoSchema.safeParse({ ...base, valorUnitCentavos: -1 }).success).toBe(false);
  });
});

describe("atualizarLancamentoSchema", () => {
  it("não preenche competência sozinho (editar a data não pode mudar o mês)", () => {
    expect(atualizarLancamentoSchema.parse({ data: "2026-09-08" }).competencia).toBeUndefined();
  });
});

describe("criarCartaoSchema", () => {
  it("aceita dia de fechamento de 1 a 31", () => {
    expect(criarCartaoSchema.safeParse({ nome: "Cartão", diaFechamento: 10 }).success).toBe(true);
    for (const dia of [0, 32, 10.5]) expect(criarCartaoSchema.safeParse({ nome: "Cartão", diaFechamento: dia }).success).toBe(false);
  });
  it("exige nome", () => {
    expect(criarCartaoSchema.safeParse({ nome: "  ", diaFechamento: 10 }).success).toBe(false);
  });
});

describe("criarRecorrenciaSchema", () => {
  const rec = { tipo: "despesa", escopo: "pessoal", categoriaId: id, descricao: "Curso", dia: 12, inicio: "2026-12" };
  it("parcela inicial só vale com total de parcelas e dentro dele", () => {
    expect(erroEm(criarRecorrenciaSchema.safeParse({ ...rec, parcelaInicial: 2 }), "parcelaInicial")).toBe(true);
    expect(erroEm(criarRecorrenciaSchema.safeParse({ ...rec, parcelas: 3, parcelaInicial: 4 }), "parcelaInicial")).toBe(true);
    expect(criarRecorrenciaSchema.safeParse({ ...rec, parcelas: 5, parcelaInicial: 4 }).success).toBe(true);
  });
  it("fim não pode ser antes do início", () => {
    expect(erroEm(criarRecorrenciaSchema.safeParse({ ...rec, fim: "2026-11" }), "fim")).toBe(true);
  });
  it("despesa exige categoria e recebimento exige cliente", () => {
    expect(erroEm(criarRecorrenciaSchema.safeParse({ ...rec, categoriaId: undefined }), "categoriaId")).toBe(true);
    expect(erroEm(criarRecorrenciaSchema.safeParse({ ...rec, tipo: "receita", categoriaId: undefined }), "clienteId")).toBe(true);
  });
  it("percentual só vale para despesa e precisa do valor", () => {
    expect(erroEm(criarRecorrenciaSchema.safeParse({ ...rec, modo: "percentual" }), "percentualBp")).toBe(true);
    expect(criarRecorrenciaSchema.safeParse({ ...rec, modo: "percentual", percentualBp: 600 }).success).toBe(true);
  });
});
