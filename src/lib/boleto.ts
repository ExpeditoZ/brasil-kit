import { somenteDigitos } from "./util.js";

/**
 * Linha digitável de boleto:
 * - bancário (47 dígitos): cobrança de bancos, com vencimento e valor;
 * - arrecadação/convênio (48 dígitos, começa com 8): contas de luz, água, tributos.
 */

export interface BoletoLido {
  tipo: "bancario" | "arrecadacao";
  valido: boolean;
  /** Código de barras (44 dígitos) reconstruído a partir da linha digitável. */
  codigoBarras: string;
  /** Valor em centavos (0 quando o boleto não traz valor). */
  valorCentavos: number;
  /** Vencimento AAAA-MM-DD (só bancário; null quando o boleto não tem vencimento). */
  vencimento: string | null;
  /** Código do banco (bancário) ou segmento (arrecadação). */
  banco?: string;
  segmento?: string;
  erros: string[];
}

/** Módulo 10: pesos 2,1,2,1… da direita para a esquerda, somando os dígitos dos produtos. */
export function modulo10(numero: string): number {
  let soma = 0;
  let peso = 2;
  for (let i = numero.length - 1; i >= 0; i--) {
    let p = Number(numero[i]) * peso;
    if (p > 9) p = Math.floor(p / 10) + (p % 10);
    soma += p;
    peso = peso === 2 ? 1 : 2;
  }
  return (10 - (soma % 10)) % 10;
}

/** Módulo 11 com pesos 2 a 9 da direita para a esquerda. Devolve o resto. */
function resto11(numero: string): number {
  let soma = 0;
  let peso = 2;
  for (let i = numero.length - 1; i >= 0; i--) {
    soma += Number(numero[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  return soma % 11;
}

/** DV geral do código de barras bancário: 0, 10 e 11 viram 1. */
const dvBancario = (n: string) => {
  const dv = 11 - resto11(n);
  return dv === 0 || dv >= 10 ? 1 : dv;
};
/** DV módulo 11 da arrecadação: 10 e 11 viram 0. */
const dvArrecadacao = (n: string) => {
  const dv = 11 - resto11(n);
  return dv >= 10 ? 0 : dv;
};

const DIA = 86_400_000;
const somaDias = (base: string, dias: number) => new Date(Date.parse(base + "T00:00:00Z") + dias * DIA).toISOString().slice(0, 10);

/**
 * Fator de vencimento -> data. O fator conta dias desde 07/10/1997 e, ao chegar
 * em 9999 (21/02/2025), recomeçou em 1000 (22/02/2025). Por isso um mesmo fator
 * tem duas datas possíveis: escolhemos a mais próxima de `referencia` (hoje, por padrão).
 */
export function fatorParaData(fator: number, referencia: Date = new Date()): string | null {
  if (fator === 0) return null;
  const candidatos = [somaDias("1997-10-07", fator)];
  if (fator >= 1000) candidatos.push(somaDias("2025-02-22", fator - 1000));
  const ref = referencia.getTime();
  return candidatos.sort((a, b) => Math.abs(Date.parse(a) - ref) - Math.abs(Date.parse(b) - ref))[0];
}

function lerBancario(l: string, referencia?: Date): BoletoLido {
  const erros: string[] = [];
  const campos = [l.slice(0, 10), l.slice(10, 21), l.slice(21, 32)];
  campos.forEach((c, i) => {
    if (modulo10(c.slice(0, -1)) !== Number(c.at(-1))) erros.push(`Dígito do campo ${i + 1} não confere.`);
  });
  const codigoBarras = l.slice(0, 4) + l[32] + l.slice(33, 47) + l.slice(4, 9) + l.slice(10, 20) + l.slice(21, 31);
  if (dvBancario(codigoBarras.slice(0, 4) + codigoBarras.slice(5)) !== Number(codigoBarras[4])) erros.push("Dígito verificador geral não confere.");
  return {
    tipo: "bancario",
    valido: erros.length === 0,
    codigoBarras,
    banco: l.slice(0, 3),
    valorCentavos: Number(l.slice(37, 47)),
    vencimento: fatorParaData(Number(l.slice(33, 37)), referencia),
    erros,
  };
}

function lerArrecadacao(l: string): BoletoLido {
  const erros: string[] = [];
  const idValor = l[2];
  if (!"6789".includes(idValor)) erros.push("Identificador de valor inválido (3º dígito deve ser 6, 7, 8 ou 9).");
  const dv = idValor === "6" || idValor === "7" ? modulo10 : dvArrecadacao;
  const blocos = [0, 1, 2, 3].map((i) => l.slice(i * 12, i * 12 + 12));
  blocos.forEach((b, i) => {
    if (dv(b.slice(0, 11)) !== Number(b[11])) erros.push(`Dígito do bloco ${i + 1} não confere.`);
  });
  const codigoBarras = blocos.map((b) => b.slice(0, 11)).join("");
  if (dv(codigoBarras.slice(0, 3) + codigoBarras.slice(4)) !== Number(codigoBarras[3])) erros.push("Dígito verificador geral não confere.");
  const efetivo = idValor === "6" || idValor === "8";
  return {
    tipo: "arrecadacao",
    valido: erros.length === 0,
    codigoBarras,
    segmento: SEGMENTOS[l[1]] ?? "Desconhecido",
    valorCentavos: efetivo ? Number(codigoBarras.slice(4, 15)) : 0,
    vencimento: null,
    erros,
  };
}

const SEGMENTOS: Record<string, string> = {
  "1": "Prefeituras",
  "2": "Saneamento",
  "3": "Energia elétrica e gás",
  "4": "Telecomunicações",
  "5": "Órgãos governamentais",
  "6": "Carnês e assemelhados",
  "7": "Multas de trânsito",
  "9": "Uso exclusivo do banco",
};

/** Lê e valida uma linha digitável (com ou sem pontos e espaços). */
export function ler(linha: string, opcoes: { referencia?: Date } = {}): BoletoLido {
  const l = somenteDigitos(linha);
  if (l.length === 47) return lerBancario(l, opcoes.referencia);
  if (l.length === 48 && l[0] === "8") return lerArrecadacao(l);
  throw new Error("A linha digitável deve ter 47 dígitos (boleto bancário) ou 48 começando com 8 (contas e tributos).");
}

export function validar(linha: string): boolean {
  try {
    return ler(linha).valido;
  } catch {
    return false;
  }
}

/** Monta uma linha digitável bancária válida a partir das partes (útil para testes e exemplos). */
export function montarBancario(p: { banco: string; vencimento: string | null; valorCentavos: number; campoLivre: string }): string {
  const fator = p.vencimento ? dataParaFator(p.vencimento) : 0;
  const semDv = p.banco.padStart(3, "0") + "9" + String(fator).padStart(4, "0") + String(p.valorCentavos).padStart(10, "0") + p.campoLivre.padStart(25, "0");
  const dv = dvBancario(semDv);
  const cb = semDv.slice(0, 4) + dv + semDv.slice(4);
  const c1 = cb.slice(0, 4) + cb.slice(19, 24);
  const c2 = cb.slice(24, 34);
  const c3 = cb.slice(34, 44);
  return c1 + modulo10(c1) + c2 + modulo10(c2) + c3 + modulo10(c3) + cb[4] + cb.slice(5, 19);
}

/** Data AAAA-MM-DD -> fator de vencimento (regra a partir de 22/02/2025). */
export function dataParaFator(data: string): number {
  const dias = Math.round((Date.parse(data + "T00:00:00Z") - Date.parse("2025-02-22T00:00:00Z")) / DIA);
  if (dias < 0) return Math.round((Date.parse(data + "T00:00:00Z") - Date.parse("1997-10-07T00:00:00Z")) / DIA);
  return 1000 + (dias % 9000);
}

/** Formata a linha digitável bancária: 00000.00000 00000.000000 00000.000000 0 00000000000000 */
export function formatar(linha: string): string {
  const l = somenteDigitos(linha);
  if (l.length === 47) return `${l.slice(0, 5)}.${l.slice(5, 10)} ${l.slice(10, 15)}.${l.slice(15, 21)} ${l.slice(21, 26)}.${l.slice(26, 32)} ${l[32]} ${l.slice(33)}`;
  if (l.length === 48) return [0, 1, 2, 3].map((i) => `${l.slice(i * 12, i * 12 + 11)}-${l[i * 12 + 11]}`).join(" ");
  return l;
}
