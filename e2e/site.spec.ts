import { expect, test } from "@playwright/test";

test("CPF e CNPJ: máscara enquanto digita, validação e gerador", async ({ page }) => {
  await page.goto("./#cpf");
  const cpf = page.getByLabel("CPF", { exact: true });
  await cpf.fill("");
  await cpf.pressSequentially("52998224724");
  await expect(cpf).toHaveValue("529.982.247-24");
  await expect(page.locator("#cpf .status")).toContainText("CPF inválido");
  await page.getByRole("button", { name: "Gerar CPF válido" }).click();
  await expect(page.locator("#cpf .status")).toContainText("CPF válido");

  const cnpj = page.getByLabel("CNPJ", { exact: true });
  await cnpj.fill("12abc34501de35");
  await expect(cnpj).toHaveValue("12.ABC.345/01DE-35");
  await expect(page.locator("#cnpj .status")).toContainText("formato alfanumérico");
  await page.getByRole("button", { name: "Gerar alfanumérico" }).click();
  await expect(page.locator("#cnpj .status")).toContainText("CNPJ válido");
});

test("PIX: gera código e QR, e lê o exemplo do Banco Central", async ({ page }) => {
  await page.goto("./#pix");
  await page.getByLabel("Valor", { exact: true }).fill("10,00");
  const codigo = page.getByLabel("Código PIX copia e cola");
  await expect(codigo).toHaveValue(/^000201.*br\.gov\.bcb\.pix.*540510\.00.*6304[0-9A-F]{4}$/);
  await expect(page.locator("#pix .qr svg").first()).toBeVisible();

  await page.getByLabel("Chave PIX").fill("chave-errada");
  await expect(page.locator("#pix .status").first()).toContainText("Chave PIX inválida");

  await page.getByRole("button", { name: "Usar o exemplo do Banco Central" }).click();
  await expect(page.locator("#pix")).toContainText("CRC confere");
  await expect(page.locator("#pix .api")).toContainText("Fulano de Tal · BRASILIA");
});

test("boleto aponta o campo com dígito errado", async ({ page }) => {
  await page.goto("./#boleto");
  const linha = page.getByLabel("Linha digitável");
  await expect(page.locator("#boleto .status")).toContainText("Linha digitável válida");
  await expect(page.locator("#boleto .api")).toContainText("R$ 159,90");
  const v = await linha.inputValue();
  await linha.fill(v.slice(0, 13) + (v[13] === "1" ? "2" : "1") + v.slice(14));
  await expect(page.locator("#boleto .status")).toContainText("não confere");
});

test("valor por extenso e QR Code", async ({ page }) => {
  await page.goto("./#extenso");
  await page.getByLabel("Valor para escrever por extenso").fill("1.000.000");
  await expect(page.locator("#extenso .result-box")).toHaveText("um milhão de reais");
  await page.getByLabel("Texto do QR Code").fill("x".repeat(300));
  await expect(page.locator("#qrcode")).toContainText(/Versão \d+/);
});

test("o brasil-kit.js publicado funciona importado direto no navegador", async ({ page }) => {
  await page.goto("./");
  const r = await page.evaluate(async () => {
    const m = await import(`${location.origin}/brasil-kit/brasil-kit.js`);
    return { cpf: m.cpf.validar("529.982.247-25"), extenso: m.extenso(2.5), svg: m.qrcode.svg("oi").startsWith("<svg") };
  });
  expect(r).toEqual({ cpf: true, extenso: "dois reais e cinquenta centavos", svg: true });
});
