import jsQR from "jsqr";
import { describe, expect, it } from "vitest";
import { pix, qrcode } from "./index";
import type { NivelCorrecao } from "./qrcode";

/** Desenha a matriz como imagem e decodifica com um leitor independente (jsQR). */
function ler(qr: qrcode.QRCode, escala = 4, margem = 4): string | null {
  const lado = (qr.tamanho + margem * 2) * escala;
  const px = new Uint8ClampedArray(lado * lado * 4).fill(255);
  for (let y = 0; y < qr.tamanho; y++)
    for (let x = 0; x < qr.tamanho; x++) {
      if (!qr.matriz[y][x]) continue;
      for (let dy = 0; dy < escala; dy++)
        for (let dx = 0; dx < escala; dx++) {
          const i = (((y + margem) * escala + dy) * lado + (x + margem) * escala + dx) * 4;
          px[i] = px[i + 1] = px[i + 2] = 0;
        }
    }
  return jsQR(px, lado, lado)?.data ?? null;
}

describe("QR Code", () => {
  it("o leitor decodifica um texto curto (versão 1)", () => {
    const qr = qrcode.gerar("Olá, Brasil!");
    expect(qr.versao).toBe(1);
    expect(qr.tamanho).toBe(21);
    expect(ler(qr)).toBe("Olá, Brasil!");
  });

  it("decodifica um PIX copia-e-cola real", () => {
    const codigo = pix.gerar({ chave: "529.982.247-25", nome: "Maria Souza", cidade: "Fortaleza", valor: 49.9 });
    const qr = qrcode.gerar(codigo);
    expect(ler(qr)).toBe(codigo);
  });

  it.each(["L", "M", "Q", "H"] as NivelCorrecao[])("funciona no nível de correção %s", (nivel) => {
    const texto = "https://expeditoz.github.io/brasil-kit/#pix";
    const qr = qrcode.gerar(texto, { nivel, aumentarNivel: false });
    expect(qr.nivel).toBe(nivel);
    expect(ler(qr)).toBe(texto);
  });

  it.each([60, 200, 400, 900])("textos maiores usam versões maiores (%i caracteres)", (n) => {
    const texto = Array.from({ length: n }, (_, i) => "abcdefghijklmnopqrstuvwxyz0123456789"[i % 36]).join("");
    const qr = qrcode.gerar(texto);
    expect(qr.tamanho).toBe(qr.versao * 4 + 17);
    expect(ler(qr, 3)).toBe(texto);
  });

  it("todas as 8 máscaras geram códigos legíveis", () => {
    for (let m = 0; m < 8; m++) expect(ler(qrcode.gerar("mascara " + m, { mascara: m }))).toBe("mascara " + m);
  });

  it("sobe o nível de correção quando cabe", () => {
    expect(qrcode.gerar("oi").nivel).toBe("H");
  });

  it("gera SVG compacto", () => {
    const s = qrcode.svg("teste", { tamanhoPx: 200 });
    expect(s.startsWith("<svg")).toBe(true);
    expect(s).toContain('width="200"');
    expect(s.match(/<path/g)).toHaveLength(1);
  });

  it("recusa texto grande demais", () => {
    expect(() => qrcode.gerar("x".repeat(3000), { nivel: "H" })).toThrow("grande demais");
  });
});
