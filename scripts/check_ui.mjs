import { chromium } from "@playwright/test";
import chromiumBinary from "@sparticuz/chromium";
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import sharp from "sharp";

await fs.mkdir(".cache/screenshots", { recursive: true });
const browser = await chromium.launch({
  executablePath: await chromiumBinary.executablePath(),
  args: chromiumBinary.args,
  headless: true,
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 960 },
  deviceScaleFactor: 1,
});
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
await page.goto("http://127.0.0.1:5173", { waitUntil: "networkidle" });
await page.locator(".main-sticker").waitFor();
await page.screenshot({
  path: ".cache/screenshots/desktop.png",
  fullPage: true,
});
assert.equal(await page.locator(".emoji-button").count(), 1943);
assert.equal(
  await page.locator(".result-badge").innerText(),
  "Fusión original de Google",
);
assert.deepEqual(errors, []);

await page.getByRole("button", { name: "iOS", exact: true }).click();
await page.waitForTimeout(500);
assert.equal(
  await page.locator(".result-badge").innerText(),
  "Composición iOS",
);
await page.screenshot({ path: ".cache/screenshots/ios.png", fullPage: true });
await page.getByRole("button", { name: "Android", exact: true }).click();
await page.getByRole("button", { name: "corona", exact: true }).click();
await page.waitForTimeout(500);
assert.equal(await page.locator(".ingredient-main").count(), 3);
assert.equal(
  await page.locator(".result-badge").innerText(),
  "Fusión mixta · 3+ emojis",
);
await page.screenshot({ path: ".cache/screenshots/three.png", fullPage: true });

await page.getByRole("button", { name: "Limpiar", exact: true }).click();
await page.getByRole("textbox", { name: "Buscar un emoji" }).fill("gato");
assert.ok((await page.locator(".emoji-button").count()) > 0);
await page.getByRole("button", { name: "cara de gato", exact: true }).click();
await page.getByRole("textbox", { name: "Buscar un emoji" }).fill("fuego");
await page.getByRole("button", { name: "fuego", exact: true }).click();
await page.waitForTimeout(400);
const downloadPromise = page.waitForEvent("download");
await page
  .getByRole("button", { name: "Descargar sticker", exact: true })
  .click();
const download = await downloadPromise;
await download.saveAs(".cache/screenshots/export.webp");
const webp = await sharp(".cache/screenshots/export.webp").metadata();
assert.equal(webp.width, 512);
assert.equal(webp.height, 512);
assert.equal(webp.hasAlpha, true);
assert.ok((await fs.stat(".cache/screenshots/export.webp")).size < 100 * 1024);

await page.getByRole("switch", { name: "Contorno blanco" }).click();
await page.waitForTimeout(400);
assert.equal(
  await page
    .getByRole("switch", { name: "Contorno blanco" })
    .getAttribute("aria-checked"),
  "true",
);
await page.getByRole("switch", { name: "Contorno blanco" }).click();
await page.getByRole("button", { name: "iMessage", exact: true }).click();
assert.equal(await page.locator("#export-size").inputValue(), "408");
const pngPromise = page.waitForEvent("download");
await page
  .getByRole("button", { name: "Descargar sticker", exact: true })
  .click();
await (await pngPromise).saveAs(".cache/screenshots/export.png");
const png = await sharp(".cache/screenshots/export.png").metadata();
assert.equal(png.width, 408);
assert.equal(png.height, 408);
assert.equal(png.hasAlpha, true);

await page
  .getByRole("button", { name: "Guardar en favoritos", exact: true })
  .click();
await page.getByRole("button", { name: /Mis creaciones/ }).click();
assert.equal(await page.locator(".favorite-card").count(), 1);
await page.getByRole("button", { name: "Cerrar", exact: true }).click();

await page.evaluate(() => {
  window.__written = 0;
  window.showDirectoryPicker = async () => ({
    name: "Prueba local",
    queryPermission: async () => "granted",
    getFileHandle: async () => ({
      createWritable: async () => ({
        write: async () => {
          window.__written++;
        },
        close: async () => {},
      }),
    }),
  });
});
await page
  .getByRole("button", { name: "Guardar en carpeta", exact: true })
  .click();
await page.waitForTimeout(300);
assert.equal(await page.evaluate(() => window.__written), 1);

await page.setViewportSize({ width: 390, height: 844 });
await page.screenshot({
  path: ".cache/screenshots/mobile.png",
  fullPage: true,
});
assert.equal(
  await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  ),
  false,
);
assert.deepEqual(errors, []);
console.log(
  "UI OK: 1.943 emojis, Android/iOS, 3+ emojis, búsqueda, PNG/WebP con alfa, favoritos, carpeta local y móvil.",
);
await browser.close();
