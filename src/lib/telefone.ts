import { somenteDigitos } from "./util.js";

/** DDDs em uso no Brasil (Anatel). */
export const DDDS: Record<string, string> = Object.fromEntries(
  (
    [
      ["SP", [11, 12, 13, 14, 15, 16, 17, 18, 19]], ["RJ", [21, 22, 24]], ["ES", [27, 28]], ["MG", [31, 32, 33, 34, 35, 37, 38]],
      ["PR", [41, 42, 43, 44, 45, 46]], ["SC", [47, 48, 49]], ["RS", [51, 53, 54, 55]], ["DF", [61]], ["GO", [62, 64]],
      ["TO", [63]], ["MT", [65, 66]], ["MS", [67]], ["AC", [68]], ["RO", [69]], ["BA", [71, 73, 74, 75, 77]], ["SE", [79]],
      ["PE", [81, 87]], ["AL", [82]], ["PB", [83]], ["RN", [84]], ["CE", [85, 88]], ["PI", [86, 89]], ["PA", [91, 93, 94]],
      ["AM", [92, 97]], ["RR", [95]], ["AP", [96]], ["MA", [98, 99]],
    ] as [string, number[]][]
  ).flatMap(([uf, ddds]) => ddds.map((d) => [String(d), uf])),
);

export interface InfoTelefone {
  ddd: string;
  numero: string;
  uf: string;
  tipo: "celular" | "fixo";
  /** Formato internacional, usado em chaves PIX e no WhatsApp: +5585999998888 */
  e164: string;
}

/** Tira o +55 / 0 / código de operadora do começo, se houver. */
function normalizar(tel: string): string {
  let d = somenteDigitos(tel);
  if (d.length >= 12 && d.startsWith("55")) d = d.slice(2);
  else if (d.length === 13 && d.startsWith("0")) d = d.slice(3); // 0 + operadora (ex.: 0 21 85...)
  else if ((d.length === 11 || d.length === 12) && d.startsWith("0")) d = d.slice(1); // 0 + DDD + número
  return d;
}

/**
 * Analisa um telefone brasileiro: DDD válido, celular (9 + 8 dígitos) ou fixo
 * (começa com 2 a 5). Aceita +55, 0 e qualquer pontuação.
 */
export function info(tel: string): InfoTelefone | null {
  const d = normalizar(tel);
  const ddd = d.slice(0, 2);
  const numero = d.slice(2);
  const uf = DDDS[ddd];
  if (!uf) return null;
  let tipo: InfoTelefone["tipo"];
  if (/^9\d{8}$/.test(numero)) tipo = "celular";
  else if (/^[2-5]\d{7}$/.test(numero)) tipo = "fixo";
  else return null;
  return { ddd, numero, uf, tipo, e164: `+55${ddd}${numero}` };
}

export const validar = (tel: string): boolean => info(tel) !== null;

/** Formata como (85) 99999-8888 ou (85) 3333-4444. Aceita entrada parcial. */
export function formatar(tel: string): string {
  const d = normalizar(tel).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  const ddd = d.slice(0, 2);
  const n = d.slice(2);
  const corte = n.length > 8 ? 5 : 4;
  return `(${ddd}) ${n.length > corte ? `${n.slice(0, corte)}-${n.slice(corte)}` : n}`;
}
