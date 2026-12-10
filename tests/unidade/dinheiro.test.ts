import { describe, expect, it } from "vitest";
import { centavosParaMoeda, centavosParaTexto, mascaraDinheiro, paraCentavos } from "@/lib/format";
import { aplicarPercentual, reaisParaCentavos } from "@/server/lib/dinheiro";

describe("dinheiro em centavos", () => {
  it("evita erro de ponto flutuante ao converter reais", () => {
    expect(reaisParaCentavos(0.1 + 0.2)).toBe(30);
    expect(reaisParaCentavos(19.9)).toBe(1990);
    expect(reaisParaCentavos(5.99)).toBe(599);
  });
  it("aplica pontos-base com arredondamento", () => {
    expect(aplicarPercentual(100_000, 600)).toBe(6_000); // 6%
    expect(aplicarPercentual(100_000, 5_200)).toBe(52_000);
    expect(aplicarPercentual(333, 5_000)).toBe(167); // 166,5 arredonda para cima
    expect(aplicarPercentual(0, 5_000)).toBe(0);
  });
});

describe("paraCentavos (texto digitado → centavos)", () => {
  it("entende o formato brasileiro", () => {
    expect(paraCentavos("14,99")).toBe(1499);
    expect(paraCentavos("1.234,56")).toBe(123_456);
    expect(paraCentavos("R$ 10")).toBe(1000);
    expect(paraCentavos("0,05")).toBe(5);
  });
  it("entende o ponto decimal", () => {
    expect(paraCentavos("1234.56")).toBe(123_456);
    expect(paraCentavos("9.9")).toBe(990);
  });
  it("devolve null para texto vazio ou sem número", () => {
    expect(paraCentavos("")).toBeNull();
    expect(paraCentavos("abc")).toBeNull();
  });
  it("faz o caminho de volta com centavosParaTexto", () => {
    for (const c of [0, 5, 990, 1499, 123_456]) expect(paraCentavos(centavosParaTexto(c))).toBe(c);
  });
});

describe("mascaraDinheiro (digitação da direita para a esquerda)", () => {
  const digitar = (teclas: string) => [...teclas].reduce((texto, t) => mascaraDinheiro(texto + t), "");

  it("começa em 0,00", () => {
    expect(mascaraDinheiro("")).toBe("0,00");
  });
  it("os dígitos entram pelos centavos", () => {
    expect(digitar("1")).toBe("0,01");
    expect(digitar("14")).toBe("0,14");
    expect(digitar("149")).toBe("1,49");
    expect(digitar("1499")).toBe("14,99");
    expect(digitar("123456")).toBe("1.234,56");
  });
  it("apagar o último caractere tira o último dígito", () => {
    expect(mascaraDinheiro("14,9")).toBe("1,49");
    expect(mascaraDinheiro("0,0")).toBe("0,00");
    expect(mascaraDinheiro("1.234,5")).toBe("123,45");
  });
  it("ignora o que não é dígito e zeros à esquerda", () => {
    expect(mascaraDinheiro("R$ 14,99")).toBe("14,99");
    expect(mascaraDinheiro("abc")).toBe("0,00");
    expect(mascaraDinheiro("0000150")).toBe("1,50");
  });
  it("não passa do limite do banco (R$ 9.999.999,99)", () => {
    expect(mascaraDinheiro("99999999999")).toBe("9.999.999,99");
  });
  it("faz o caminho de ida e volta com paraCentavos", () => {
    for (const c of [0, 1, 99, 100, 1499, 123_456, 999_999_999]) expect(paraCentavos(centavosParaMoeda(c))).toBe(c);
    expect(paraCentavos(mascaraDinheiro("1499"))).toBe(1499);
  });
});
