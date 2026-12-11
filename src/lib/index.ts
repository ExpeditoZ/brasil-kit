/**
 * brasil-kit — utilitários brasileiros sem dependências.
 * Cada módulo é um namespace: cpf.validar(), pix.gerar(), qrcode.svg()...
 */
export * as cpf from "./cpf.js";
export * as cnpj from "./cnpj.js";
export * as cep from "./cep.js";
export * as telefone from "./telefone.js";
export * as pix from "./pix.js";
export * as boleto from "./boleto.js";
export * as qrcode from "./qrcode.js";
export { extenso, numeroPorExtenso } from "./extenso.js";
