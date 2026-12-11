import { describe, expect, it } from "vitest";
import { cep, cnpj, cpf, telefone } from "./index";

describe("CPF", () => {
  it("valida com e sem pontuação", () => {
    expect(cpf.validar("529.982.247-25")).toBe(true);
    expect(cpf.validar("52998224725")).toBe(true);
    expect(cpf.validar("111.444.777-35")).toBe(true);
  });
  it("rejeita dígito errado, tamanho errado e repetidos", () => {
    expect(cpf.validar("529.982.247-24")).toBe(false);
    expect(cpf.validar("5299822472")).toBe(false);
    expect(cpf.validar("111.111.111-11")).toBe(false);
    expect(cpf.validar("")).toBe(false);
  });
  it("formata, inclusive entrada parcial (máscara)", () => {
    expect(cpf.formatar("52998224725")).toBe("529.982.247-25");
    expect(cpf.formatar("5299")).toBe("529.9");
    expect(cpf.formatar("5299822")).toBe("529.982.2");
    expect(cpf.formatar("529982247")).toBe("529.982.247");
    expect(cpf.formatar("5299822472")).toBe("529.982.247-2");
  });
  it("gera CPFs válidos", () => {
    for (let i = 0; i < 200; i++) expect(cpf.validar(cpf.gerar())).toBe(true);
    expect(cpf.gerar({ formatado: true })).toMatch(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/);
  });
  it("informa a região fiscal", () => {
    expect(cpf.regiao("529.982.247-25")).toBe("ES e RJ");
    expect(cpf.regiao("000")).toBeNull();
  });
});

describe("CNPJ", () => {
  it("valida o formato numérico", () => {
    expect(cnpj.validar("11.222.333/0001-81")).toBe(true);
    expect(cnpj.validar("11222333000181")).toBe(true);
    expect(cnpj.validar("11.222.333/0001-80")).toBe(false);
    expect(cnpj.validar("00.000.000/0000-00")).toBe(false);
  });
  it("valida o formato alfanumérico (exemplo da Receita Federal)", () => {
    expect(cnpj.validar("12.ABC.345/01DE-35")).toBe(true);
    expect(cnpj.validar("12abc34501de35")).toBe(true);
    expect(cnpj.validar("12.ABC.345/01DE-34")).toBe(false);
    expect(cnpj.validar("12.ABC.345/01DE-3A")).toBe(false); // DV é sempre número
    expect(cnpj.alfanumerico("12.ABC.345/01DE-35")).toBe(true);
    expect(cnpj.alfanumerico("11.222.333/0001-81")).toBe(false);
  });
  it("formata e identifica matriz/filial", () => {
    expect(cnpj.formatar("12abc34501de35")).toBe("12.ABC.345/01DE-35");
    expect(cnpj.formatar("112223")).toBe("11.222.3");
    expect(cnpj.tipo("11.222.333/0001-81")).toBe("matriz");
  });
  it("gera CNPJs válidos nos dois formatos", () => {
    for (let i = 0; i < 200; i++) {
      expect(cnpj.validar(cnpj.gerar())).toBe(true);
      const alfa = cnpj.gerar({ alfanumerico: true });
      expect(cnpj.validar(alfa)).toBe(true);
      expect(cnpj.alfanumerico(alfa)).toBe(true);
    }
    expect(cnpj.tipo(cnpj.gerar({ filial: 2 }))).toBe("filial");
  });
});

describe("CEP", () => {
  it("valida, formata e descobre o estado", () => {
    expect(cep.validar("60110-001")).toBe(true);
    expect(cep.validar("00000-123")).toBe(false);
    expect(cep.validar("6011")).toBe(false);
    expect(cep.formatar("60110001")).toBe("60110-001");
    expect(cep.formatar("601")).toBe("601");
    expect(cep.uf("60110-001")).toBe("CE");
    expect(cep.uf("01310-100")).toBe("SP");
    expect(cep.uf("70040-010")).toBe("DF");
    expect(cep.uf("69900-000")).toBe("AC");
  });
  it("busca no ViaCEP (fetch simulado)", async () => {
    const fake = (async (url: string) => {
      expect(url).toBe("https://viacep.com.br/ws/01001000/json/");
      return new Response(JSON.stringify({ cep: "01001-000", logradouro: "Praça da Sé", complemento: "lado ímpar", bairro: "Sé", localidade: "São Paulo", uf: "SP", ibge: "3550308", ddd: "11" }));
    }) as typeof fetch;
    expect(await cep.buscar("01001-000", { fetch: fake })).toMatchObject({ cidade: "São Paulo", uf: "SP", logradouro: "Praça da Sé" });
    const naoExiste = (async () => new Response(JSON.stringify({ erro: true }))) as unknown as typeof fetch;
    expect(await cep.buscar("99999-999", { fetch: naoExiste })).toBeNull();
    await expect(cep.buscar("123")).rejects.toThrow("CEP inválido");
  });
});

describe("telefone", () => {
  it("analisa celular e fixo com DDD válido", () => {
    expect(telefone.info("(85) 99999-8888")).toEqual({ ddd: "85", numero: "999998888", uf: "CE", tipo: "celular", e164: "+5585999998888" });
    expect(telefone.info("+55 11 3333-4444")).toMatchObject({ uf: "SP", tipo: "fixo" });
    expect(telefone.info("085 99999 8888")).toMatchObject({ ddd: "85" });
  });
  it("rejeita DDD inexistente e números mal formados", () => {
    expect(telefone.validar("(20) 99999-8888")).toBe(false);
    expect(telefone.validar("(85) 89999-8888")).toBe(false);
    expect(telefone.validar("(85) 1333-4444")).toBe(false);
  });
  it("formata, inclusive parcial", () => {
    expect(telefone.formatar("85999998888")).toBe("(85) 99999-8888");
    expect(telefone.formatar("8533334444")).toBe("(85) 3333-4444");
    expect(telefone.formatar("859")).toBe("(85) 9");
    expect(telefone.formatar("+55 85 99999-8888")).toBe("(85) 99999-8888");
  });
});
