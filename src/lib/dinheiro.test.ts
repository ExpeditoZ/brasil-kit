import { describe, expect, it } from "vitest";
import { boleto, extenso, numeroPorExtenso, pix } from "./index";

describe("extenso", () => {
  it.each([
    [0, "zero"], [1, "um"], [16, "dezesseis"], [21, "vinte e um"], [100, "cem"], [101, "cento e um"],
    [200, "duzentos"], [999, "novecentos e noventa e nove"], [1000, "mil"], [1001, "mil e um"],
    [1100, "mil e cem"], [1234, "mil duzentos e trinta e quatro"], [2000, "dois mil"],
    [1_000_000, "um milhão"], [1_200_000, "um milhão e duzentos mil"], [2_000_500, "dois milhões e quinhentos"],
    [1_234_567, "um milhão duzentos e trinta e quatro mil quinhentos e sessenta e sete"],
  ])("%i -> %s", (n, s) => {
    expect(numeroPorExtenso(n)).toBe(s);
  });

  it("feminino", () => {
    expect(numeroPorExtenso(2, { feminino: true })).toBe("duas");
    expect(numeroPorExtenso(201, { feminino: true })).toBe("duzentas e uma");
  });

  it.each([
    [1, "um real"], [0.01, "um centavo"], [0.5, "cinquenta centavos"], [2.01, "dois reais e um centavo"],
    [1234.56, "mil duzentos e trinta e quatro reais e cinquenta e seis centavos"],
    [1_000_000, "um milhão de reais"], [1_500_000, "um milhão e quinhentos mil reais"], [0, "zero reais"],
  ])("R$ %d -> %s", (v, s) => {
    expect(extenso(v)).toBe(s);
  });

  it("aceita centavos inteiros e evita erro de ponto flutuante", () => {
    expect(extenso(123456, { centavos: true })).toBe("mil duzentos e trinta e quatro reais e cinquenta e seis centavos");
    expect(extenso(0.1 + 0.2)).toBe("trinta centavos");
    expect(() => extenso(-1)).toThrow();
  });
});

describe("PIX", () => {
  it("CRC16-CCITT bate com o valor de referência", () => {
    expect(pix.crc16("123456789")).toBe("29B1");
  });

  it("lê o exemplo do manual do Banco Central", () => {
    const codigo = "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D";
    const lido = pix.ler(codigo);
    expect(lido).toMatchObject({ chave: "123e4567-e12b-12d1-a456-426655440000", tipoChave: "aleatoria", nome: "Fulano de Tal", cidade: "BRASILIA", txid: "***", crcValido: true });
    expect(lido.valor).toBeUndefined();
    expect(pix.ler(codigo.slice(0, -1) + "E").crcValido).toBe(false);
  });

  it("gera um código que ele mesmo lê de volta", () => {
    const codigo = pix.gerar({ chave: "(85) 99999-8888", nome: "José Antônio da Silva Júnior Neto", cidade: "Fortaleza", valor: 1234.5, txid: "PEDIDO-123", descricao: "Pedido 123" });
    expect(codigo).toContain("br.gov.bcb.pix");
    expect(codigo).toContain("5407" + "1234.50");
    const lido = pix.ler(codigo);
    expect(lido).toMatchObject({ chave: "+5585999998888", tipoChave: "telefone", nome: "Jose Antonio da Silva Jun", cidade: "Fortaleza", valor: 1234.5, txid: "PEDIDO123", descricao: "Pedido 123", crcValido: true });
  });

  it("identifica e normaliza chaves", () => {
    expect(pix.validarChave("529.982.247-25")).toEqual({ tipo: "cpf", chave: "52998224725" });
    expect(pix.validarChave("11.222.333/0001-81")).toEqual({ tipo: "cnpj", chave: "11222333000181" });
    expect(pix.validarChave("Fulano@Exemplo.com")).toEqual({ tipo: "email", chave: "fulano@exemplo.com" });
    expect(pix.validarChave("+55 85 99999-8888")).toEqual({ tipo: "telefone", chave: "+5585999998888" });
    expect(pix.validarChave("123E4567-E12B-12D1-A456-426655440000")?.tipo).toBe("aleatoria");
    expect(pix.validarChave("abc")).toBeNull();
  });

  it("explica entradas inválidas", () => {
    expect(() => pix.gerar({ chave: "xyz", nome: "A", cidade: "B" })).toThrow("Chave PIX inválida");
    expect(() => pix.gerar({ chave: "529.982.247-25", nome: "", cidade: "B" })).toThrow("nome");
    expect(() => pix.gerar({ chave: "529.982.247-25", nome: "A", cidade: "B", valor: -5 })).toThrow("Valor");
    expect(() => pix.ler("abc")).toThrow();
  });
});

describe("boleto", () => {
  it("monta e lê de volta um boleto bancário", () => {
    const linha = boleto.montarBancario({ banco: "001", vencimento: "2026-12-20", valorCentavos: 15990, campoLivre: "0000002900015834002101718" });
    expect(linha).toHaveLength(47);
    const lido = boleto.ler(linha);
    expect(lido).toMatchObject({ tipo: "bancario", valido: true, banco: "001", valorCentavos: 15990, vencimento: "2026-12-20", erros: [] });
    expect(lido.codigoBarras).toHaveLength(44);
    expect(boleto.formatar(linha)).toMatch(/^\d{5}\.\d{5} \d{5}\.\d{6} \d{5}\.\d{6} \d \d{14}$/);
  });

  it("aponta qual dígito está errado", () => {
    const linha = boleto.montarBancario({ banco: "237", vencimento: null, valorCentavos: 0, campoLivre: "1234567890123456789012345" });
    const errado = linha.slice(0, 12) + ((Number(linha[12]) + 1) % 10) + linha.slice(13);
    const lido = boleto.ler(errado);
    expect(lido.valido).toBe(false);
    expect(lido.erros[0]).toContain("campo 2");
    expect(boleto.ler(linha).vencimento).toBeNull();
  });

  it("fator de vencimento antes e depois do recomeço de 2025", () => {
    expect(boleto.fatorParaData(1000, new Date("2000-07-01"))).toBe("2000-07-03");
    expect(boleto.fatorParaData(9999, new Date("2025-02-01"))).toBe("2025-02-21");
    expect(boleto.fatorParaData(1000, new Date("2025-03-01"))).toBe("2025-02-22");
    expect(boleto.dataParaFator("2025-02-22")).toBe(1000);
  });

  it("lê conta de consumo (arrecadação, 48 dígitos)", () => {
    // Código de barras (44): 8 + segmento 3 (energia) + id 6 (valor efetivo, módulo 10) + DV + valor (11) + 29 livres
    const corpo = "836" + "00000012345" + "00012026121500000000000000000";
    expect(corpo).toHaveLength(43);
    const cb = corpo.slice(0, 3) + boleto.modulo10(corpo) + corpo.slice(3);
    const linha = [0, 1, 2, 3].map((i) => cb.slice(i * 11, i * 11 + 11)).map((b) => b + boleto.modulo10(b)).join("");
    const lido = boleto.ler(linha);
    expect(lido).toMatchObject({ tipo: "arrecadacao", valido: true, segmento: "Energia elétrica e gás", valorCentavos: 12345 });
  });

  it("rejeita tamanho errado", () => {
    expect(() => boleto.ler("123")).toThrow("47 dígitos");
    expect(boleto.validar("123")).toBe(false);
  });
});
