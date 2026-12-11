import { somenteDigitos } from "./util.js";

export const limpar = (cep: string): string => somenteDigitos(cep);

/** CEP tem 8 dígitos e não começa com 00000 (faixa inexistente). */
export function validar(cep: string): boolean {
  const d = limpar(cep);
  return /^\d{8}$/.test(d) && !d.startsWith("00000");
}

/** Formata como 00000-000. Aceita entrada parcial. */
export const formatar = (cep: string): string => limpar(cep).slice(0, 8).replace(/^(\d{5})(\d)/, "$1-$2");

/** Faixas de CEP por estado (pelos 5 primeiros dígitos), segundo os Correios. */
const FAIXAS: [number, number, string][] = [
  [1000, 19999, "SP"], [20000, 28999, "RJ"], [29000, 29999, "ES"], [30000, 39999, "MG"],
  [40000, 48999, "BA"], [49000, 49999, "SE"], [50000, 56999, "PE"], [57000, 57999, "AL"],
  [58000, 58999, "PB"], [59000, 59999, "RN"], [60000, 63999, "CE"], [64000, 64999, "PI"],
  [65000, 65999, "MA"], [66000, 68899, "PA"], [68900, 68999, "AP"], [69000, 69299, "AM"],
  [69300, 69399, "RR"], [69400, 69899, "AM"], [69900, 69999, "AC"], [70000, 72799, "DF"],
  [72800, 72999, "GO"], [73000, 73699, "DF"], [73700, 76799, "GO"], [76800, 76999, "RO"],
  [77000, 77999, "TO"], [78000, 78899, "MT"], [79000, 79999, "MS"], [80000, 87999, "PR"],
  [88000, 89999, "SC"], [90000, 99999, "RS"],
];

/** Estado (UF) a partir do CEP, sem consultar a internet. */
export function uf(cep: string): string | null {
  if (!validar(cep)) return null;
  const n = Number(limpar(cep).slice(0, 5));
  return FAIXAS.find(([a, b]) => n >= a && n <= b)?.[2] ?? null;
}

export interface Endereco {
  cep: string;
  logradouro: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  ibge: string;
  ddd: string;
}

/**
 * Busca o endereço na API pública e gratuita do ViaCEP (precisa de internet).
 * Devolve `null` se o CEP não existir.
 */
export async function buscar(cep: string, opcoes: { fetch?: typeof fetch; signal?: AbortSignal } = {}): Promise<Endereco | null> {
  if (!validar(cep)) throw new Error("CEP inválido: precisa ter 8 dígitos.");
  const f = opcoes.fetch ?? fetch;
  const res = await f(`https://viacep.com.br/ws/${limpar(cep)}/json/`, { signal: opcoes.signal });
  if (!res.ok) throw new Error(`ViaCEP respondeu ${res.status}`);
  const j = await res.json();
  if (j.erro) return null;
  return { cep: j.cep, logradouro: j.logradouro, complemento: j.complemento, bairro: j.bairro, cidade: j.localidade, uf: j.uf, ibge: j.ibge, ddd: j.ddd };
}
