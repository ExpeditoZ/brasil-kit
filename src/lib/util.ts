/** Mantém só os dígitos: "123.456.789-09" -> "12345678909". */
export const somenteDigitos = (valor: string | number): string => String(valor ?? "").replace(/\D/g, "");

/** Todos os caracteres iguais ("111.111.111-11") passam no cálculo, mas não são documentos válidos. */
export const repetido = (s: string): boolean => s.length > 0 && /^(.)\1*$/.test(s);

/** Inteiro aleatório em [0, max). Usa crypto quando disponível. */
export function aleatorio(max: number): number {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c?.getRandomValues) return c.getRandomValues(new Uint32Array(1))[0] % max;
  return Math.floor(Math.random() * max);
}

/** Remove acentos: "São Paulo" -> "Sao Paulo". */
export const semAcentos = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
