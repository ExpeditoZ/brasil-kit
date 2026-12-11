import { aleatorio, repetido } from "./util.js";

/**
 * CNPJ numérico (12.345.678/0001-95) e alfanumérico (12.ABC.345/01DE-35).
 * A partir de julho de 2026 a Receita Federal passou a emitir CNPJs com letras
 * nas 12 primeiras posições. Os dois dígitos verificadores continuam numéricos.
 * No cálculo, cada caractere vale (código ASCII − 48): "0"–"9" = 0–9, "A" = 17 … "Z" = 42.
 */

const PESOS_1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const PESOS_2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const ALFANUM = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function digito(base: string, pesos: number[]): number {
  let soma = 0;
  for (let i = 0; i < base.length; i++) soma += (base.charCodeAt(i) - 48) * pesos[i];
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

/** Remove pontuação e deixa as letras maiúsculas: "12.abc.345/01de-35" -> "12ABC34501DE35". */
export const limpar = (cnpj: string): string => String(cnpj ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");

/** Valida CNPJ numérico ou alfanumérico (com ou sem pontuação). */
export function validar(cnpj: string): boolean {
  const c = limpar(cnpj);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || repetido(c)) return false;
  const d1 = digito(c.slice(0, 12), PESOS_1);
  const d2 = digito(c.slice(0, 12) + d1, PESOS_2);
  return d1 === Number(c[12]) && d2 === Number(c[13]);
}

/** true se o CNPJ tem letras (formato novo). */
export const alfanumerico = (cnpj: string): boolean => /[A-Z]/.test(limpar(cnpj));

/** Formata como 00.000.000/0000-00. Aceita entrada parcial. */
export function formatar(cnpj: string): string {
  const c = limpar(cnpj).slice(0, 14);
  return c
    .replace(/^(\w{2})(\w)/, "$1.$2")
    .replace(/^(\w{2})\.(\w{3})(\w)/, "$1.$2.$3")
    .replace(/^(\w{2})\.(\w{3})\.(\w{3})(\w)/, "$1.$2.$3/$4")
    .replace(/\/(\w{4})(\w{1,2})$/, "/$1-$2");
}

/** Matriz (0001) ou filial (0002 em diante), pelas posições 9 a 12. */
export function tipo(cnpj: string): "matriz" | "filial" | null {
  const c = limpar(cnpj);
  if (!validar(c)) return null;
  return c.slice(8, 12) === "0001" ? "matriz" : "filial";
}

/** Gera um CNPJ válido aleatório. Com `alfanumerico: true`, usa o formato novo. */
export function gerar(opcoes: { formatado?: boolean; alfanumerico?: boolean; filial?: number } = {}): string {
  const chars = opcoes.alfanumerico ? ALFANUM : "0123456789";
  let raiz: string;
  do {
    raiz = Array.from({ length: 8 }, () => chars[aleatorio(chars.length)]).join("");
  } while (repetido(raiz) || (opcoes.alfanumerico && !/[A-Z]/.test(raiz)));
  const base = raiz + String(opcoes.filial ?? 1).padStart(4, "0");
  const d1 = digito(base, PESOS_1);
  const cnpj = base + d1 + digito(base + d1, PESOS_2);
  return opcoes.formatado ? formatar(cnpj) : cnpj;
}
