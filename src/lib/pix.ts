import * as cnpjMod from "./cnpj.js";
import * as cpfMod from "./cpf.js";
import { info as telInfo } from "./telefone.js";
import { semAcentos } from "./util.js";

/**
 * PIX "copia e cola" (BR Code), no padrão EMV QRCPS-MPM definido pelo Banco Central.
 * O texto é uma sequência de campos ID (2 dígitos) + tamanho (2 dígitos) + valor,
 * terminada por um CRC16 que protege contra erros de digitação.
 */

export type TipoChave = "cpf" | "cnpj" | "email" | "telefone" | "aleatoria";

/** CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF), em hexadecimal com 4 dígitos. */
export function crc16(texto: string): string {
  let crc = 0xffff;
  const bytes = new TextEncoder().encode(texto);
  for (const b of bytes) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Identifica o tipo da chave PIX e devolve no formato que o PIX exige
 * (CPF/CNPJ só com dígitos, telefone +55…, e-mail em minúsculas).
 */
export function validarChave(chave: string): { tipo: TipoChave; chave: string } | null {
  const c = chave.trim();
  if (UUID.test(c)) return { tipo: "aleatoria", chave: c.toLowerCase() };
  if (EMAIL.test(c) && c.length <= 77) return { tipo: "email", chave: c.toLowerCase() };
  if (c.startsWith("+")) {
    const t = telInfo(c);
    return t ? { tipo: "telefone", chave: t.e164 } : null;
  }
  if (cpfMod.validar(c)) return { tipo: "cpf", chave: cpfMod.limpar(c) };
  if (cnpjMod.validar(c)) return { tipo: "cnpj", chave: cnpjMod.limpar(c) };
  // Celular sem "+55", como "(85) 99999-8888". Um número de 11 dígitos que também é
  // um CPF válido já foi tratado como CPF acima (para telefone, use o formato +55).
  const t = telInfo(c);
  if (t?.tipo === "celular") return { tipo: "telefone", chave: t.e164 };
  return null;
}

export interface DadosPix {
  /** Chave PIX de quem recebe (CPF, CNPJ, e-mail, telefone ou aleatória). */
  chave: string;
  /** Nome de quem recebe (até 25 caracteres; acentos são removidos). */
  nome: string;
  /** Cidade de quem recebe (até 15 caracteres). */
  cidade: string;
  /** Valor em reais. Sem valor, quem paga digita o valor no app do banco. */
  valor?: number;
  /** Identificador da transação (até 25 letras/números). Padrão: "***". */
  txid?: string;
  /** Mensagem para quem paga (opcional). */
  descricao?: string;
  /** Se true, o QR só pode ser pago uma vez (campo 01 = 12). */
  unico?: boolean;
}

const campo = (id: string, valor: string) => {
  const len = new TextEncoder().encode(valor).length;
  if (len > 99) throw new Error(`Campo ${id} passa de 99 caracteres.`);
  return id + String(len).padStart(2, "0") + valor;
};
const limparTexto = (s: string, max: number) =>
  semAcentos(s)
    .replace(/[^A-Za-z0-9 .,\-/@]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/** Gera o código PIX copia-e-cola (estático). Lança erro com mensagem clara se algo estiver inválido. */
export function gerar(dados: DadosPix): string {
  const chave = validarChave(dados.chave);
  if (!chave) throw new Error("Chave PIX inválida.");
  const nome = limparTexto(dados.nome, 25);
  const cidade = limparTexto(dados.cidade, 15);
  if (!nome) throw new Error("Informe o nome de quem recebe.");
  if (!cidade) throw new Error("Informe a cidade de quem recebe.");
  if (dados.valor !== undefined && !(dados.valor > 0 && dados.valor < 1e10)) throw new Error("Valor inválido.");
  const txid = (dados.txid ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";

  const conta =
    campo("00", "br.gov.bcb.pix") + campo("01", chave.chave) + (dados.descricao ? campo("02", limparTexto(dados.descricao, 72)) : "");
  const payload =
    campo("00", "01") +
    (dados.unico ? campo("01", "12") : "") +
    campo("26", conta) +
    campo("52", "0000") +
    campo("53", "986") +
    (dados.valor !== undefined ? campo("54", dados.valor.toFixed(2)) : "") +
    campo("58", "BR") +
    campo("59", nome) +
    campo("60", cidade) +
    campo("62", campo("05", txid)) +
    "6304";
  return payload + crc16(payload);
}

export interface PixLido {
  chave: string;
  tipoChave: TipoChave | null;
  nome: string;
  cidade: string;
  valor?: number;
  txid: string;
  descricao?: string;
  unico: boolean;
  /** URL de PIX dinâmico (cobrança gerada pelo banco), quando houver. */
  url?: string;
  crcValido: boolean;
}

/** Lê a sequência ID-tamanho-valor do BR Code. */
export function campos(texto: string): Map<string, string> {
  const out = new Map<string, string>();
  let i = 0;
  while (i < texto.length) {
    const id = texto.slice(i, i + 2);
    const len = Number(texto.slice(i + 2, i + 4));
    if (!/^\d{2}$/.test(id) || !Number.isInteger(len) || i + 4 + len > texto.length) throw new Error("Código PIX malformado.");
    out.set(id, texto.slice(i + 4, i + 4 + len));
    i += 4 + len;
  }
  return out;
}

/** Lê um PIX copia-e-cola e mostra o que tem dentro (e se o CRC confere). */
export function ler(codigo: string): PixLido {
  const texto = codigo.trim();
  const f = campos(texto);
  if (f.get("00") !== "01") throw new Error("Não é um código PIX (BR Code).");
  const contaRaw = f.get("26");
  if (!contaRaw) throw new Error("Código sem dados da conta PIX (campo 26).");
  const conta = campos(contaRaw);
  if (conta.get("00")?.toLowerCase() !== "br.gov.bcb.pix") throw new Error("Não é um código PIX (BR Code).");
  const extra = f.get("62") ? campos(f.get("62")!) : new Map<string, string>();
  const crc = f.get("63") ?? "";
  const chave = conta.get("01") ?? "";
  const valor = f.get("54");
  return {
    chave,
    tipoChave: chave ? (validarChave(chave)?.tipo ?? null) : null,
    nome: f.get("59") ?? "",
    cidade: f.get("60") ?? "",
    valor: valor ? Number(valor) : undefined,
    txid: extra.get("05") ?? "",
    descricao: conta.get("02"),
    unico: f.get("01") === "12",
    url: conta.get("25"),
    crcValido: crc.toUpperCase() === crc16(texto.slice(0, texto.length - 4)),
  };
}
