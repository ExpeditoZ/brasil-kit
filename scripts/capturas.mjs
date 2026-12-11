// Gera as capturas de tela do README (precisa do preview rodando: npm run preview)
import { chromium, devices } from "@playwright/test";

const BASE = process.env.BASE ?? "http://localhost:4178/brasil-kit/";
const b = await chromium.launch();
const opts = { locale: "pt-BR", colorScheme: "light", reducedMotion: "reduce" };
const desk = await b.newPage({ viewport: { width: 1280, height: 820 }, ...opts });
await desk.goto(BASE);
await desk.waitForTimeout(400);
await desk.screenshot({ path: "docs/inicio.png" });
for (const id of ["pix", "cnpj", "boleto"]) {
  await desk.locator(`#${id}`).scrollIntoViewIfNeeded();
  await desk.evaluate((i) => document.getElementById(i).scrollIntoView(), id);
  await desk.waitForTimeout(200);
  await desk.screenshot({ path: `docs/${id}.png` });
}
const phone = await b.newPage({ ...devices["Pixel 7"], ...opts });
await phone.goto(BASE + "#pix");
await phone.waitForTimeout(400);
await phone.screenshot({ path: "docs/pix-celular.png" });
await b.close();
console.log("capturas geradas");
