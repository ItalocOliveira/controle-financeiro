import { describe, expect, it } from "vitest";
import {
  COMPETENCIA_RE, competenciaDaCompra, dataNaCompetencia, dataVencimento, diferencaMeses, somarMeses, ultimoDia,
} from "@/server/lib/competencia";

describe("somarMeses", () => {
  it("avança e volta atravessando o ano", () => {
    expect(somarMeses("2026-11", 1)).toBe("2026-12");
    expect(somarMeses("2026-12", 1)).toBe("2027-01");
    expect(somarMeses("2027-01", -1)).toBe("2026-12");
    expect(somarMeses("2026-03", -14)).toBe("2025-01");
    expect(somarMeses("2026-05", 0)).toBe("2026-05");
  });
});

describe("diferencaMeses", () => {
  it("conta meses entre competências, com sinal", () => {
    expect(diferencaMeses("2026-09", "2026-12")).toBe(3);
    expect(diferencaMeses("2026-12", "2027-02")).toBe(2);
    expect(diferencaMeses("2027-01", "2026-12")).toBe(-1);
  });
});

describe("ultimoDia e dataNaCompetencia", () => {
  it("respeita fevereiro e anos bissextos", () => {
    expect(ultimoDia("2026-02")).toBe(28);
    expect(ultimoDia("2028-02")).toBe(29);
    expect(ultimoDia("2026-04")).toBe(30);
    expect(ultimoDia("2026-12")).toBe(31);
  });
  it("limita o dia ao último dia do mês", () => {
    expect(dataNaCompetencia("2026-02", 31)).toBe("2026-02-28");
    expect(dataNaCompetencia("2026-04", 31)).toBe("2026-04-30");
    expect(dataNaCompetencia("2026-05", 8)).toBe("2026-05-08");
  });
});

describe("competenciaDaCompra (fatura do cartão)", () => {
  it("sem cartão vale o mês da data", () => {
    expect(competenciaDaCompra("2026-11-25")).toBe("2026-11");
    expect(competenciaDaCompra("2026-11-25", null)).toBe("2026-11");
  });
  it("até o dia de fechamento (inclusive) fica no mês", () => {
    expect(competenciaDaCompra("2026-12-08", 10)).toBe("2026-12");
    expect(competenciaDaCompra("2026-12-10", 10)).toBe("2026-12");
  });
  it("depois do fechamento vai para o mês seguinte", () => {
    expect(competenciaDaCompra("2026-11-11", 10)).toBe("2026-12");
    expect(competenciaDaCompra("2026-11-20", 10)).toBe("2026-12");
  });
  it("vira o ano em dezembro", () => {
    expect(competenciaDaCompra("2026-12-31", 10)).toBe("2027-01");
  });
});

describe("COMPETENCIA_RE", () => {
  it("aceita AAAA-MM válidos e recusa o resto", () => {
    for (const ok of ["2026-01", "2026-12"]) expect(COMPETENCIA_RE.test(ok)).toBe(true);
    for (const ruim of ["2026-13", "2026-00", "26-01", "2026-1", "2026-01-01", ""]) expect(COMPETENCIA_RE.test(ruim)).toBe(false);
  });
});

describe("dataVencimento", () => {
  it("vencendo depois do fechamento, é no mesmo mês", () => {
    expect(dataVencimento("2026-12", 3, 10)).toBe("2026-12-10");
  });

  it("vencendo antes do fechamento, é no mês seguinte", () => {
    expect(dataVencimento("2026-12", 25, 5)).toBe("2027-01-05");
  });

  it("sem dia de vencimento, usa o do fechamento", () => {
    expect(dataVencimento("2026-12", 18)).toBe("2026-12-18");
    expect(dataVencimento("2026-12", 18, null)).toBe("2026-12-18");
  });

  it("limita ao último dia do mês", () => {
    expect(dataVencimento("2027-02", 20, 31)).toBe("2027-02-28");
  });
});
