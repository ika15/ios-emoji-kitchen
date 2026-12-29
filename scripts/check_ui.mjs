import { chromium } from "@playwright/test";
import chromiumBinary from "@sparticuz/chromium";
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import sharp from "sharp";

const baseURL = process.env.EK_BASE_URL || "http://127.0.0.1:5173";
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
const requests = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("request", (request) => requests.push(request.url()));

async function downloadCurrent(filename) {
  const promise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Descargar sticker", exact: true })
    .click();
  const download = await promise;
  const destination = `.cache/screenshots/${filename}`;
  await download.saveAs(destination);
  return destination;
}

async function checkImage(filename, format, size, limit) {
  const metadata = await sharp(filename).metadata();
  assert.equal(metadata.format, format);
  assert.equal(metadata.width, size);
  assert.equal(metadata.height, size);
  assert.equal(metadata.hasAlpha, true);
  assert.ok((await fs.stat(filename)).size <= limit * 1024);
}

await page.goto(baseURL, { waitUntil: "networkidle" });
await page.locator(".main-sticker").waitFor();
await page.screenshot({ path: ".cache/screenshots/desktop.png", fullPage: true });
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
  "Cadena de fusiones · 3 emojis",
);
assert.ok(
  requests.some((url) => url.includes("/art/1f451_1f525.png")),
  "The second adjacent pair should use its bundled Gboard artwork",
);
await page.screenshot({ path: ".cache/screenshots/three.png", fullPage: true });
await checkImage(await downloadCurrent("chain.webp"), "webp", 512, 100);

await page.getByRole("button", { name: "Limpiar", exact: true }).click();
const search = page.getByRole("textbox", { name: "Buscar un emoji" });
await search.fill("animales");
assert.ok((await page.locator(".emoji-button").count()) > 100);
await search.fill("gato");
assert.ok((await page.locator(".emoji-button").count()) > 0);
await page.getByRole("button", { name: "cara de gato", exact: true }).click();
await search.fill("fuego");
await page.getByRole("button", { name: "fuego", exact: true }).click();
await page.waitForTimeout(400);
await checkImage(await downloadCurrent("export.webp"), "webp", 512, 100);

// A platform preset must not permit an incompatible export.
await page.locator(".format-switch button").nth(0).click();
assert.equal(
  await page.getByRole("button", { name: "Descargar sticker", exact: true }).isDisabled(),
  true,
);
await page.locator(".format-switch button").nth(1).click();
await page.locator("#export-size").selectOption("256");
assert.equal(
  await page.getByRole("button", { name: "Descargar sticker", exact: true }).isDisabled(),
  true,
);
await page.locator("#export-size").selectOption("512");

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
await checkImage(await downloadCurrent("export.png"), "png", 408, 500);

await page.getByRole("button", { name: "Signal", exact: true }).click();
assert.equal(await page.locator("#export-size").inputValue(), "512");
await checkImage(await downloadCurrent("signal.webp"), "webp", 512, 300);

await page.getByRole("button", { name: "Telegram", exact: true }).click();
assert.equal(await page.locator("#export-size").inputValue(), "512");
await checkImage(await downloadCurrent("telegram.png"), "png", 512, 512);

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

// Download and folder saving are separate actions, even after choosing a folder.
await downloadCurrent("download-after-folder.png");
assert.equal(await page.evaluate(() => window.__written), 1);

await page.setViewportSize({ width: 390, height: 844 });
await page.screenshot({ path: ".cache/screenshots/mobile.png", fullPage: true });
assert.equal(
  await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  ),
  false,
);
const remoteRequests = requests.filter(
  (url) => /^https?:/i.test(url) && !url.startsWith(baseURL),
);
assert.deepEqual(remoteRequests, [], "The studio must not request remote assets");
assert.deepEqual(errors, []);
console.log(
  "UI OK: 1.943 emojis, Android/iOS, pair chain, category search, all four transparent exports, favorites, folder/download separation, offline assets and mobile layout.",
);
await browser.close();
