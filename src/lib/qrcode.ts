/**
 * Gerador de QR Code escrito do zero (ISO/IEC 18004), modo byte (UTF-8),
 * versões 1 a 40 e os quatro níveis de correção de erro.
 *
 * Passos: dados -> bits -> blocos com correção Reed-Solomon -> matriz com
 * padrões fixos -> escolha da máscara com menor penalidade.
 */

export type NivelCorrecao = "L" | "M" | "Q" | "H";
const NIVEIS: NivelCorrecao[] = ["L", "M", "Q", "H"];
const FORMAT_BITS: Record<NivelCorrecao, number> = { L: 1, M: 0, Q: 3, H: 2 };

// Tabelas da norma, indexadas por [nível][versão] (índice 0 não é usado).
// prettier-ignore
const ECC_POR_BLOCO: Record<NivelCorrecao, number[]> = {
  L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  Q: [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  H: [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
};
// prettier-ignore
const NUM_BLOCOS: Record<NivelCorrecao, number[]> = {
  L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  Q: [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  H: [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
};

/** Quantos módulos da matriz sobram para dados + correção numa versão. */
function modulosDeDados(v: number): number {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) {
    const n = Math.floor(v / 7) + 2;
    r -= (25 * n - 10) * n - 55;
    if (v >= 7) r -= 36;
  }
  return r;
}
const bytesDeDados = (v: number, n: NivelCorrecao) => Math.floor(modulosDeDados(v) / 8) - ECC_POR_BLOCO[n][v] * NUM_BLOCOS[n][v];

// ---------- Reed-Solomon sobre GF(2^8), polinômio 0x11D ----------
function mulGF(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}
function divisorRS(grau: number): number[] {
  const r = new Array<number>(grau).fill(0);
  r[grau - 1] = 1;
  let raiz = 1;
  for (let i = 0; i < grau; i++) {
    for (let j = 0; j < grau; j++) {
      r[j] = mulGF(r[j], raiz);
      if (j + 1 < grau) r[j] ^= r[j + 1];
    }
    raiz = mulGF(raiz, 0x02);
  }
  return r;
}
function restoRS(dados: number[], divisor: number[]): number[] {
  const r = new Array<number>(divisor.length).fill(0);
  for (const b of dados) {
    const fator = b ^ (r.shift() as number);
    r.push(0);
    divisor.forEach((c, i) => (r[i] ^= mulGF(c, fator)));
  }
  return r;
}

export interface OpcoesQR {
  /** Nível de correção: L (7%), M (15%, padrão), Q (25%) ou H (30%). */
  nivel?: NivelCorrecao;
  /** Sobe o nível de correção se couber na mesma versão (padrão: true). */
  aumentarNivel?: boolean;
  /** Força uma máscara (0–7). Por padrão escolhe a de menor penalidade. */
  mascara?: number;
}

export interface QRCode {
  versao: number;
  tamanho: number;
  nivel: NivelCorrecao;
  mascara: number;
  /** matriz[y][x] = true para módulo escuro */
  matriz: boolean[][];
}

/** Gera a matriz do QR Code para um texto (UTF-8). */
export function gerar(texto: string, opcoes: OpcoesQR = {}): QRCode {
  const bytes = Array.from(new TextEncoder().encode(texto));
  let nivel = opcoes.nivel ?? "M";

  // 1. Menor versão em que os dados cabem.
  let versao = 1;
  const bitsNecessarios = (v: number) => 4 + (v <= 9 ? 8 : 16) + bytes.length * 8;
  while (versao <= 40 && bitsNecessarios(versao) > bytesDeDados(versao, nivel) * 8) versao++;
  if (versao > 40) throw new Error("Texto grande demais para um QR Code.");
  if (opcoes.aumentarNivel !== false) {
    for (const n of NIVEIS.slice(NIVEIS.indexOf(nivel) + 1)) if (bitsNecessarios(versao) <= bytesDeDados(versao, n) * 8) nivel = n;
  }

  // 2. Bits: modo byte (0100), tamanho, dados, terminador e preenchimento.
  const bits: number[] = [];
  const push = (valor: number, n: number) => {
    for (let i = n - 1; i >= 0; i--) bits.push((valor >>> i) & 1);
  };
  push(0b0100, 4);
  push(bytes.length, versao <= 9 ? 8 : 16);
  bytes.forEach((b) => push(b, 8));
  const capacidade = bytesDeDados(versao, nivel) * 8;
  push(0, Math.min(4, capacidade - bits.length));
  push(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < capacidade; pad ^= 0xec ^ 0x11) push(pad, 8);
  const dados: number[] = [];
  for (let i = 0; i < bits.length; i += 8) dados.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));

  // 3. Divide em blocos, calcula a correção de cada um e intercala.
  const numBlocos = NUM_BLOCOS[nivel][versao];
  const eccLen = ECC_POR_BLOCO[nivel][versao];
  const totalBytes = Math.floor(modulosDeDados(versao) / 8);
  const curtos = numBlocos - (totalBytes % numBlocos);
  const lenCurto = Math.floor(totalBytes / numBlocos);
  const divisor = divisorRS(eccLen);
  const blocos: number[][] = [];
  for (let i = 0, k = 0; i < numBlocos; i++) {
    const len = lenCurto - eccLen + (i < curtos ? 0 : 1);
    const dat = dados.slice(k, k + len);
    k += len;
    const ecc = restoRS(dat, divisor);
    if (i < curtos) dat.push(0);
    blocos.push(dat.concat(ecc));
  }
  const final: number[] = [];
  for (let i = 0; i < blocos[0].length; i++)
    for (let j = 0; j < blocos.length; j++) if (i !== lenCurto - eccLen || j >= curtos) final.push(blocos[j][i]);

  // 4. Matriz com padrões de função e dados.
  const m = new Matriz(versao);
  m.desenharPadroes();
  m.desenharDados(final);

  // 5. Máscara de menor penalidade.
  let mascara = opcoes.mascara ?? -1;
  if (mascara < 0) {
    let melhor = Infinity;
    for (let k = 0; k < 8; k++) {
      m.aplicarMascara(k);
      m.desenharFormato(nivel, k);
      const p = m.penalidade();
      if (p < melhor) {
        melhor = p;
        mascara = k;
      }
      m.aplicarMascara(k); // desfaz (XOR)
    }
  }
  m.aplicarMascara(mascara);
  m.desenharFormato(nivel, mascara);
  return { versao, tamanho: m.tamanho, nivel, mascara, matriz: m.mod };
}

class Matriz {
  readonly tamanho: number;
  readonly mod: boolean[][];
  private funcao: boolean[][];

  constructor(readonly versao: number) {
    this.tamanho = versao * 4 + 17;
    this.mod = Array.from({ length: this.tamanho }, () => new Array<boolean>(this.tamanho).fill(false));
    this.funcao = Array.from({ length: this.tamanho }, () => new Array<boolean>(this.tamanho).fill(false));
  }

  private set(x: number, y: number, escuro: boolean) {
    this.mod[y][x] = escuro;
    this.funcao[y][x] = true;
  }

  desenharPadroes() {
    const t = this.tamanho;
    for (let i = 0; i < t; i++) {
      this.set(6, i, i % 2 === 0); // linhas de sincronismo
      this.set(i, 6, i % 2 === 0);
    }
    for (const [x, y] of [[3, 3], [t - 4, 3], [3, t - 4]]) this.localizador(x, y);
    const pos = this.posicoesAlinhamento();
    const n = pos.length;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) continue;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) this.set(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    this.desenharFormato("M", 0); // reserva a área; o valor real vem depois
    this.desenharVersao();
  }

  private localizador(cx: number, cy: number) {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= this.tamanho || y >= this.tamanho) continue;
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        this.set(x, y, d !== 2 && d !== 4);
      }
  }

  private posicoesAlinhamento(): number[] {
    if (this.versao === 1) return [];
    const n = Math.floor(this.versao / 7) + 2;
    const passo = Math.floor((this.versao * 8 + n * 3 + 5) / (n * 4 - 4)) * 2;
    const r = [6];
    for (let p = this.tamanho - 7; r.length < n; p -= passo) r.splice(1, 0, p);
    return r;
  }

  desenharFormato(nivel: NivelCorrecao, mascara: number) {
    const data = (FORMAT_BITS[nivel] << 3) | mascara;
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = ((data << 10) | rem) ^ 0x5412;
    const b = (i: number) => ((bits >>> i) & 1) === 1;
    const t = this.tamanho;
    for (let i = 0; i <= 5; i++) this.set(8, i, b(i));
    this.set(8, 7, b(6));
    this.set(8, 8, b(7));
    this.set(7, 8, b(8));
    for (let i = 9; i < 15; i++) this.set(14 - i, 8, b(i));
    for (let i = 0; i < 8; i++) this.set(t - 1 - i, 8, b(i));
    for (let i = 8; i < 15; i++) this.set(8, t - 15 + i, b(i));
    this.set(8, t - 8, true); // módulo escuro fixo
  }

  private desenharVersao() {
    if (this.versao < 7) return;
    let rem = this.versao;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (this.versao << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = ((bits >>> i) & 1) === 1;
      const a = this.tamanho - 11 + (i % 3);
      const b = Math.floor(i / 3);
      this.set(a, b, bit);
      this.set(b, a, bit);
    }
  }

  /** Preenche em zigue-zague, de baixo para cima, em colunas de 2, pulando a coluna 6. */
  desenharDados(dados: number[]) {
    const t = this.tamanho;
    let i = 0;
    for (let direita = t - 1; direita >= 1; direita -= 2) {
      if (direita === 6) direita = 5;
      for (let v = 0; v < t; v++)
        for (let j = 0; j < 2; j++) {
          const x = direita - j;
          const subindo = ((direita + 1) & 2) === 0;
          const y = subindo ? t - 1 - v : v;
          if (!this.funcao[y][x] && i < dados.length * 8) {
            this.mod[y][x] = ((dados[i >>> 3] >>> (7 - (i & 7))) & 1) === 1;
            i++;
          }
        }
    }
  }

  aplicarMascara(k: number) {
    for (let y = 0; y < this.tamanho; y++)
      for (let x = 0; x < this.tamanho; x++) {
        if (this.funcao[y][x]) continue;
        let inv: boolean;
        switch (k) {
          case 0: inv = (x + y) % 2 === 0; break;
          case 1: inv = y % 2 === 0; break;
          case 2: inv = x % 3 === 0; break;
          case 3: inv = (x + y) % 3 === 0; break;
          case 4: inv = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break;
          case 5: inv = ((x * y) % 2) + ((x * y) % 3) === 0; break;
          case 6: inv = (((x * y) % 2) + ((x * y) % 3)) % 2 === 0; break;
          default: inv = (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
        }
        if (inv) this.mod[y][x] = !this.mod[y][x];
      }
  }

  /** Penalidade da norma: sequências longas, blocos 2×2, padrões parecidos com o localizador e equilíbrio claro/escuro. */
  penalidade(): number {
    const t = this.tamanho;
    const m = this.mod;
    let p = 0;
    const linha = (get: (i: number) => boolean) => {
      let run = 1;
      for (let i = 1; i <= t; i++) {
        if (i < t && get(i) === get(i - 1)) run++;
        else {
          if (run >= 5) p += run - 2;
          run = 1;
        }
      }
      // 1:1:3:1:1 com 4 claros de um lado
      for (let i = 0; i + 10 < t + 4; i++) {
        const v = (k: number) => (k < 0 || k >= t ? false : get(k));
        const nucleo = v(i) && !v(i + 1) && v(i + 2) && v(i + 3) && v(i + 4) && !v(i + 5) && v(i + 6);
        if (!nucleo) continue;
        const antes = !v(i - 1) && !v(i - 2) && !v(i - 3) && !v(i - 4);
        const depois = !v(i + 7) && !v(i + 8) && !v(i + 9) && !v(i + 10);
        if (antes || depois) p += 40;
      }
    };
    for (let y = 0; y < t; y++) linha((x) => m[y][x]);
    for (let x = 0; x < t; x++) linha((y) => m[y][x]);
    let escuros = 0;
    for (let y = 0; y < t; y++)
      for (let x = 0; x < t; x++) {
        if (m[y][x]) escuros++;
        if (x < t - 1 && y < t - 1) {
          const c = m[y][x];
          if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3;
        }
      }
    const total = t * t;
    p += Math.floor(Math.abs(escuros * 20 - total * 10) / total) * 10;
    return p;
  }
}

/**
 * Gera um SVG pronto para colocar na página ou salvar como arquivo.
 * Usa um único <path>, então o arquivo fica pequeno.
 */
export function svg(texto: string, opcoes: OpcoesQR & { margem?: number; cor?: string; fundo?: string; tamanhoPx?: number } = {}): string {
  const qr = gerar(texto, opcoes);
  const margem = opcoes.margem ?? 4;
  const lado = qr.tamanho + margem * 2;
  let d = "";
  qr.matriz.forEach((linha, y) => {
    let x = 0;
    while (x < qr.tamanho) {
      if (!linha[x]) {
        x++;
        continue;
      }
      let fim = x;
      while (fim < qr.tamanho && linha[fim]) fim++;
      d += `M${x + margem} ${y + margem}h${fim - x}v1h-${fim - x}z`;
      x = fim;
    }
  });
  const px = opcoes.tamanhoPx ? ` width="${opcoes.tamanhoPx}" height="${opcoes.tamanhoPx}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lado} ${lado}"${px} shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${opcoes.fundo ?? "#fff"}"/><path d="${d}" fill="${opcoes.cor ?? "#000"}"/></svg>`;
}
