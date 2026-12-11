/**
 * Valor por extenso em português (cheques, recibos, contratos).
 * extenso(1234.56) -> "mil duzentos e trinta e quatro reais e cinquenta e seis centavos"
 */

const UNIDADES = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const DEZENAS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const CENTENAS = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];
// [singular, plural]
const ESCALAS: [string, string][] = [["", ""], ["mil", "mil"], ["milhão", "milhões"], ["bilhão", "bilhões"], ["trilhão", "trilhões"]];

/** 0 a 999 por extenso, com "um"/"uma" conforme o gênero. */
function ate999(n: number, feminino = false): string {
  if (n === 100) return "cem";
  const c = Math.floor(n / 100);
  const resto = n % 100;
  const partes: string[] = [];
  if (c) partes.push(feminino ? CENTENAS[c].replace(/os$/, "as") : CENTENAS[c]);
  if (resto) {
    if (resto < 20) partes.push(UNIDADES[resto]);
    else {
      const u = resto % 10;
      partes.push(u ? `${DEZENAS[Math.floor(resto / 10)]} e ${UNIDADES[u]}` : DEZENAS[Math.floor(resto / 10)]);
    }
  }
  let s = partes.join(" e ");
  if (feminino) s = s.replace(/\bum$/, "uma").replace(/\bdois$/, "duas");
  return s;
}

/** Número inteiro por extenso ("mil e duzentos", "dois milhões e quinhentos mil"). */
export function numeroPorExtenso(n: number, opcoes: { feminino?: boolean } = {}): string {
  if (!Number.isInteger(n) || n < 0) throw new Error("Use um número inteiro não negativo.");
  if (n >= 1e15) throw new Error("Número grande demais (máximo: 999 trilhões).");
  if (n === 0) return "zero";
  const grupos: number[] = [];
  for (let x = n; x > 0; x = Math.floor(x / 1000)) grupos.push(x % 1000);

  const partes: { texto: string; valor: number }[] = [];
  for (let i = grupos.length - 1; i >= 0; i--) {
    const g = grupos[i];
    if (!g) continue;
    let texto: string;
    if (i === 1 && g === 1) texto = "mil"; // "mil", não "um mil"
    else {
      texto = ate999(g, opcoes.feminino && i <= 1);
      if (i > 0) texto += " " + ESCALAS[i][g === 1 ? 0 : 1];
    }
    partes.push({ texto, valor: g });
  }
  // "e" só antes do último grupo, quando ele é menor que 100 ou uma centena redonda:
  // "mil e cem", "mil e vinte", "um milhão e duzentos mil", mas "mil duzentos e trinta".
  return partes
    .map((p, i) => {
      if (i === 0) return p.texto;
      const ultimo = i === partes.length - 1;
      return (ultimo && (p.valor < 100 || p.valor % 100 === 0) ? " e " : " ") + p.texto;
    })
    .join("");
}

/**
 * Valor em reais por extenso. Aceita número (1234.56) ou centavos inteiros
 * com `{ centavos: true }` (123456), o que evita erros de ponto flutuante.
 */
export function extenso(valor: number, opcoes: { centavos?: boolean; moeda?: [string, string]; fracao?: [string, string] } = {}): string {
  const totalCentavos = opcoes.centavos ? valor : Math.round(valor * 100);
  if (!Number.isFinite(totalCentavos) || totalCentavos < 0) throw new Error("Valor inválido.");
  const [moedaS, moedaP] = opcoes.moeda ?? ["real", "reais"];
  const [fracS, fracP] = opcoes.fracao ?? ["centavo", "centavos"];
  const inteiro = Math.floor(totalCentavos / 100);
  const cent = totalCentavos % 100;

  const partes: string[] = [];
  if (inteiro > 0) {
    let t = numeroPorExtenso(inteiro);
    // "um milhão de reais", "dois bilhões de reais" (escala redonda leva "de")
    const redondo = inteiro >= 1e6 && inteiro % 1e6 === 0;
    t += redondo ? ` de ${moedaP}` : ` ${inteiro === 1 ? moedaS : moedaP}`;
    partes.push(t);
  }
  if (cent > 0) partes.push(`${numeroPorExtenso(cent)} ${cent === 1 ? fracS : fracP}`);
  if (partes.length === 0) return `zero ${moedaP}`;
  return partes.join(" e ");
}
