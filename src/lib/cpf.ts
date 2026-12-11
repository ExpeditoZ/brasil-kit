import { aleatorio, repetido, somenteDigitos } from "./util.js";

/** Calcula um dígito verificador do CPF (pesos decrescentes a partir de `pesoInicial`). */
function digito(base: string, pesoInicial: number): number {
  let soma = 0;
  for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (pesoInicial - i);
  const resto = (soma * 10) % 11;
  return resto === 10 ? 0 : resto;
}

/** Remove pontuação: "123.456.789-09" -> "12345678909". */
export const limpar = (cpf: string): string => somenteDigitos(cpf);

/** Valida o CPF (com ou sem pontuação). */
export function validar(cpf: string): boolean {
  const d = limpar(cpf);
  if (d.length !== 11 || repetido(d)) return false;
  return digito(d.slice(0, 9), 10) === Number(d[9]) && digito(d.slice(0, 10), 11) === Number(d[10]);
}

/** Formata como 000.000.000-00. Aceita entrada parcial (útil em máscaras de input). */
export function formatar(cpf: string): string {
  const d = limpar(cpf).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
}

/** Gera um CPF válido aleatório (para testes e dados fictícios). */
export function gerar(opcoes: { formatado?: boolean } = {}): string {
  let base: string;
  do base = Array.from({ length: 9 }, () => aleatorio(10)).join("");
  while (repetido(base));
  const d1 = digito(base, 10);
  const cpf = base + d1 + digito(base + d1, 11);
  return opcoes.formatado ? formatar(cpf) : cpf;
}

/**
 * Região fiscal de emissão, indicada pelo 9º dígito.
 * Ex.: final 3 = CE, MA e PI.
 */
export function regiao(cpf: string): string | null {
  const d = limpar(cpf);
  if (!validar(d)) return null;
  return REGIOES[Number(d[8])];
}

const REGIOES = [
  "RS",
  "DF, GO, MS, MT e TO",
  "AC, AM, AP, PA, RO e RR",
  "CE, MA e PI",
  "AL, PB, PE e RN",
  "BA e SE",
  "MG",
  "ES e RJ",
  "SP",
  "PR e SC",
];
