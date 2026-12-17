import { describe, expect, it } from "vitest";
import { resumirPagamentos } from "@/server/lib/pagamentos";

const conta = (id: string, data: string, totalCentavos: number, status: "pendente" | "pago", cartaoId?: string) => ({ id, descricao: `Conta ${id}`, data, totalCentavos, status, cartaoId });

describe("resumirPagamentos", () => {
  it("separa o que foi pago do que falta pagar", () => {
    const r = resumirPagamentos([conta("a", "2026-12-05", 10_000, "pago"), conta("b", "2026-12-20", 25_000, "pendente"), conta("c", "2026-12-28", 5_000, "pendente")], "2026-12-10");
    expect(r.pagoCentavos).toBe(10_000);
    expect(r.faltaPagarCentavos).toBe(30_000);
    expect(r.quantidadePendentes).toBe(2);
  });

  it("a próxima conta é a pendente futura mais perto de hoje", () => {
    const r = resumirPagamentos([conta("a", "2026-12-28", 5_000, "pendente"), conta("b", "2026-12-20", 25_000, "pendente"), conta("c", "2026-12-02", 900, "pendente")], "2026-12-10");
    expect(r.proxima).toMatchObject({ id: "b", atrasada: false });
  });

  it("hoje conta como futura", () => {
    expect(resumirPagamentos([conta("a", "2026-12-10", 100, "pendente")], "2026-12-10").proxima).toMatchObject({ id: "a", atrasada: false });
  });

  it("sem pendentes futuras, mostra a vencida mais antiga como atrasada", () => {
    const r = resumirPagamentos([conta("a", "2026-12-08", 100, "pendente"), conta("b", "2026-12-03", 200, "pendente")], "2026-12-10");
    expect(r.proxima).toMatchObject({ id: "b", atrasada: true });
  });

  it("tudo pago: nada falta e não há próxima", () => {
    const r = resumirPagamentos([conta("a", "2026-12-05", 10_000, "pago")], "2026-12-10");
    expect(r).toEqual({ pagoCentavos: 10_000, faltaPagarCentavos: 0, quantidadePendentes: 0, proxima: null });
  });

  it("mês sem despesas", () => {
    expect(resumirPagamentos([], "2026-12-10")).toEqual({ pagoCentavos: 0, faltaPagarCentavos: 0, quantidadePendentes: 0, proxima: null });
  });

  describe("faturas de cartão", () => {
    const faturas = new Map([["c1", { nome: "Cartão A", vencimento: "2026-12-25" }]]);

    it("as compras pendentes do cartão viram uma conta só, com o vencimento da fatura", () => {
      const r = resumirPagamentos([conta("a", "2026-12-02", 10_000, "pendente", "c1"), conta("b", "2026-12-09", 5_000, "pendente", "c1"), conta("c", "2026-12-30", 100, "pendente")], "2026-12-10", faturas);
      expect(r.faltaPagarCentavos).toBe(15_100);
      expect(r.quantidadePendentes).toBe(2);
      expect(r.proxima).toMatchObject({ id: "fatura:c1", descricao: "Fatura Cartão A", data: "2026-12-25", totalCentavos: 15_000, atrasada: false });
    });

    it("compras já pagas do cartão ficam no pago e não entram na fatura a pagar", () => {
      const r = resumirPagamentos([conta("a", "2026-12-02", 10_000, "pago", "c1"), conta("b", "2026-12-09", 5_000, "pendente", "c1")], "2026-12-10", faturas);
      expect(r.pagoCentavos).toBe(10_000);
      expect(r.proxima?.totalCentavos).toBe(5_000);
    });

    it("cartão desconhecido conta como conta comum", () => {
      const r = resumirPagamentos([conta("a", "2026-12-12", 700, "pendente", "outro")], "2026-12-10", faturas);
      expect(r.proxima).toMatchObject({ id: "a", totalCentavos: 700 });
    });
  });
});
