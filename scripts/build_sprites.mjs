import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const publicDir = path.join(root, "public");
const spritesDir = path.join(publicDir, "sprites");
const kitchen = JSON.parse(
  await fs.readFile(path.join(root, ".cache/kitchen.json"), "utf8"),
);
const apple = JSON.parse(
  await fs.readFile(
    path.join(root, "node_modules/emoji-datasource-apple/emoji.json"),
    "utf8",
  ),
);
const spanish = JSON.parse(
  await fs.readFile(
    path.join(root, "node_modules/emojibase-data/es/data.json"),
    "utf8",
  ),
);
const normalize = (id) =>
  id.toLowerCase().replaceAll("-fe0f", "").replaceAll("fe0f-", "");
const byNormalized = new Map(
  apple.map((item) => [normalize(item.unified), item]),
);
const spanishByNormalized = new Map(
  spanish.map((item) => [normalize(item.hexcode), item]),
);
const kitchenByNormalized = new Map(
  Object.entries(kitchen.emoji).map(([id, item]) => [
    normalize(id),
    [id, item],
  ]),
);
const categoryMap = {
  "smileys & emotion": "faces",
  "people & body": "people",
  "animals & nature": "animals",
  "food & drink": "food",
  "travel & places": "travel",
  activities: "activities",
  objects: "objects",
  symbols: "symbols",
  flags: "flags",
  component: "people",
};
const groupMap = [
  "faces",
  "people",
  "people",
  "animals",
  "food",
  "travel",
  "activities",
  "objects",
  "symbols",
  "flags",
];
const entries = new Map();

function add(id, value, source, translated) {
  const normalized = normalize(id);
  if (entries.has(normalized)) return;
  const unicode =
    value.emoji ||
    translated?.emoji ||
    String.fromCodePoint(...id.split("-").map((code) => parseInt(code, 16)));
  const category =
    categoryMap[(value.category || source?.category || "").toLowerCase()] ||
    groupMap[translated?.group] ||
    "objects";
  entries.set(normalized, {
    id,
    emoji: unicode,
    name:
      translated?.label ||
      value.alt?.replaceAll("_", " ") ||
      source?.name?.toLowerCase() ||
      unicode,
    keywords: [
      ...new Set(
        [
          ...(translated?.tags || []),
          ...(value.keywords || []),
          ...(source?.short_names || []),
          source?.short_name || "",
          value.alt || "",
        ].filter(Boolean),
      ),
    ],
    category,
    kitchen: Boolean(kitchenByNormalized.get(normalized)),
    order: value.gBoardOrder ?? source?.sort_order ?? translated?.order ?? 9999,
    image: source?.image || `${id}.png`,
  });
}

for (const [id, value] of Object.entries(kitchen.emoji)) {
  const normalized = normalize(id);
  add(
    id,
    value,
    byNormalized.get(normalized),
    spanishByNormalized.get(normalized),
  );
}
for (const source of apple) {
  const normalized = normalize(source.unified);
  const known = kitchenByNormalized.get(normalized);
  if (known) continue;
  add(
    source.unified.toLowerCase(),
    {},
    source,
    spanishByNormalized.get(normalized),
  );
}
for (const translated of spanish) {
  const normalized = normalize(translated.hexcode);
  if (entries.has(normalized)) continue;
  add(
    translated.hexcode.toLowerCase(),
    {},
    byNormalized.get(normalized),
    translated,
  );
}

const emojis = [...entries.values()];
const kitchenIds = Object.keys(kitchen.emoji);
const hiresIds = [
  ...new Set([
    ...kitchenIds,
    ...kitchen.popular.filter((id) => entries.has(normalize(id))),
  ]),
];
const hiresPositions = new Map(
  hiresIds.map((id, index) => [normalize(id), index]),
);

const paddedId = (id = "") =>
  id
    .split("-")
    .map((part) =>
      /^[0-9a-f]{1,3}$/i.test(part) ? part.padStart(4, "0") : part,
    )
    .join("-");

async function sourceImage(style, item, hires = false) {
  if (hires) {
    const candidates = [
      item.id,
      normalize(item.id),
      paddedId(item.id),
      paddedId(normalize(item.id)),
    ];
    for (const candidate of [...new Set(candidates)]) {
      const file = path.join(root, ".cache/hires", style, `${candidate}.png`);
      try {
        await fs.access(file);
        return file;
      } catch {}
    }
  }
  const candidates = [
    item.image,
    `${item.id}.png`,
    `${normalize(item.id)}.png`,
    `${paddedId(item.id)}.png`,
    `${paddedId(normalize(item.id))}.png`,
  ].filter(Boolean);
  for (const candidate of candidates) {
    const file = path.join(
      root,
      "node_modules",
      `emoji-datasource-${style}`,
      "img",
      style,
      "64",
      candidate,
    );
    try {
      await fs.access(file);
      return file;
    } catch {}
  }
  if (!hires) {
    const file = path.join(root, ".cache/hires", style, `${item.id}.png`);
    try {
      await fs.access(file);
      return file;
    } catch {}
  }
  return null;
}

async function buildSheets(style, items, tile, columns, prefix, hires = false) {
  const perSheet = columns * columns;
  const sheets = Math.ceil(items.length / perSheet);
  for (let sheet = 0; sheet < sheets; sheet++) {
    const batch = items.slice(sheet * perSheet, (sheet + 1) * perSheet);
    const composite = [];
    for (let index = 0; index < batch.length; index++) {
      const item = batch[index];
      const file = await sourceImage(style, item, hires);
      if (!file) continue;
      const input = await sharp(file)
        .resize(tile, tile, { fit: "contain", background: "#00000000" })
        .png()
        .toBuffer();
      composite.push({
        input,
        left: (index % columns) * tile,
        top: Math.floor(index / columns) * tile,
      });
      if (hires)
        item.hires = [sheet, index % columns, Math.floor(index / columns)];
      else item.grid = [sheet, index % columns, Math.floor(index / columns)];
    }
    const output = path.join(spritesDir, style, `${prefix}-${sheet}.webp`);
    await sharp({
      create: {
        width: columns * tile,
        height: columns * tile,
        channels: 4,
        background: "#00000000",
      },
    })
      .composite(composite)
      .webp({ quality: 90, alphaQuality: 100 })
      .toFile(output);
  }
}

for (const style of ["apple", "google"])
  await fs.mkdir(path.join(spritesDir, style), { recursive: true });
for (const style of ["apple", "google"]) {
  for (const item of emojis) delete item.grid;
  await buildSheets(style, emojis, 64, 32, "grid");
  const hiresItems = hiresIds
    .map((id) => entries.get(normalize(id)))
    .filter(Boolean);
  for (const item of hiresItems) delete item.hires;
  await buildSheets(style, hiresItems, 160, 12, "hires", true);
  for (const item of emojis) {
    if (style === "apple")
      item.apple = { grid: item.grid || null, hires: item.hires || null };
    else item.google = { grid: item.grid || null, hires: item.hires || null };
  }
}
for (const item of emojis) {
  delete item.grid;
  delete item.hires;
  delete item.image;
}
const data = {
  emojis,
  popular: kitchen.popular,
  pairs: kitchen.pairs,
  art: kitchen.art,
  kitchenCount: Object.keys(kitchen.emoji).length,
};
await fs.writeFile(
  path.join(publicDir, "data/catalog.json"),
  JSON.stringify(data),
);
console.log(
  `Sprites creados: ${emojis.length} emojis, ${hiresIds.length} de alta resolución, ${kitchen.art.length} fusiones originales.`,
);
