import fs from "node:fs/promises";

const kitchen = JSON.parse(await fs.readFile(".cache/kitchen.json", "utf8"));
const catalog = JSON.parse(
  await fs.readFile("public/data/catalog.json", "utf8"),
);
catalog.art = kitchen.art;
catalog.pairs = kitchen.pairs;
catalog.popular = kitchen.popular;
catalog.kitchenCount = Object.keys(kitchen.emoji).length;
await fs.writeFile("public/data/catalog.json", JSON.stringify(catalog));
console.log(`Catálogo actualizado: ${catalog.art.length} originales locales.`);
