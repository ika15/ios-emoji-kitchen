export const MAX_EMOJIS = 8;
export const DEFAULT_SELECTION = ["1f431", "1f525"];
export const CATEGORY_LABELS = {
  all: "Todos",
  faces: "Caras",
  animals: "Animales",
  food: "Comida",
  travel: "Viajes",
  activities: "Actividades",
  objects: "Objetos",
  symbols: "Símbolos",
  people: "Personas",
  flags: "Banderas",
};
export const CATEGORY_DESCRIPTIONS = {
  faces: "Caras, emociones y expresiones",
  animals: "Animales y naturaleza",
  food: "Comida y bebidas",
  travel: "Viajes, lugares y transporte",
  activities: "Actividades y deportes",
  objects: "Objetos y símbolos de uso diario",
  symbols: "Símbolos, signos y números",
  people: "Personas, cuerpos y componentes",
  flags: "Banderas y banderines",
};
export const normalizeId = (id = "") =>
  id.toLowerCase().replaceAll("-fe0f", "").replaceAll("fe0f-", "");
export const pairKey = (a, b) => [a, b].sort().join("|");
// Gboard has pair artwork, not official multi-emoji artwork. Keep the
// selected order so each adjacent pair can be rendered as a chain link.
export const pairChain = (ids = []) =>
  ids.slice(1).map((id, index) => [ids[index], id]);
export const normalizeSearch = (value = "") =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export function findEmoji(catalog, id) {
  if (!catalog) return null;
  return (
    catalog.emojis.find(
      (item) => item.id === id || normalizeId(item.id) === normalizeId(id),
    ) || null
  );
}

export function artFilename(catalog, a, b) {
  if (!catalog) return null;
  const key = pairKey(a, b).replace("|", "_");
  const match = catalog.art.find(
    (name) => name === key || name.startsWith(`${key}.`),
  );
  return match ? (match.includes(".") ? match : `${match}.png`) : null;
}

export function artUrl(catalog, a, b, imported = {}) {
  const key = pairKey(a, b);
  if (imported[key]) return imported[key];
  const file = artFilename(catalog, a, b);
  return file ? `/art/${file}` : null;
}

export function isOfficial(catalog, a, b) {
  return catalog?.pairs.includes(pairKey(a, b)) || false;
}

export function getSprite(emoji, style = "android", hires = false) {
  if (!emoji) return null;
  return (
    emoji[style === "ios" ? "apple" : "google"]?.[hires ? "hires" : "grid"] ||
    null
  );
}

export function searchEmojis(catalog, query, category = "all") {
  if (!catalog) return [];
  const term = normalizeSearch(query);
  const popular = new Map(
    (catalog.popular || []).map((id, index) => [normalizeId(id), index]),
  );
  return catalog.emojis
    .filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!term) return true;
      const categoryLabel = CATEGORY_LABELS[item.category] || item.category;
      const categoryDescription = CATEGORY_DESCRIPTIONS[item.category] || "";
      return normalizeSearch(
        `${item.name || ""} ${item.description || ""} ${item.emoji || ""} ${item.id || ""} ${categoryLabel || ""} ${categoryDescription} ${(item.keywords || []).join(" ")}`,
      ).includes(term);
    })
    .sort((a, b) => {
      if (term)
        return (
          Number(b.name.toLowerCase().startsWith(term)) -
          Number(a.name.toLowerCase().startsWith(term))
        );
      const pa = popular.get(normalizeId(a.id)) ?? 9999;
      const pb = popular.get(normalizeId(b.id)) ?? 9999;
      return pa - pb || a.order - b.order;
    });
}

export const SUGGESTIONS = [
  { ids: ["1f431", "1f451"], title: "Gato real", color: "#31283d" },
  { ids: ["1f951", "2764-fe0f"], title: "Aguacate love", color: "#26382e" },
  { ids: ["1f438", "2615"], title: "Café con rana", color: "#332c27" },
  { ids: ["1f431", "1f308"], title: "Gato arcoíris", color: "#292e40" },
  { ids: ["1f47b", "1f525"], title: "Fantasma en llamas", color: "#3b282d" },
  { ids: ["1f43b", "1f353"], title: "Oso fresa", color: "#3b2933" },
  { ids: ["1f436", "1f525"], title: "Perro caliente", color: "#3b2e25" },
  { ids: ["1f355", "1f525"], title: "Pizza picante", color: "#3b2926" },
  { ids: ["1f480", "2764-fe0f"], title: "Amor mortal", color: "#3b2836" },
  { ids: ["1f600", "2b50"], title: "Estrella feliz", color: "#343025" },
  { ids: ["1f431", "1f680"], title: "Gato espacial", color: "#292b3d" },
  { ids: ["1f431", "1f98b"], title: "Gato mariposa", color: "#302b3d" },
];

export const PLATFORMS = {
  whatsapp: {
    name: "WhatsApp",
    format: "webp",
    size: 512,
    limit: 100,
    note: "WebP · 512 × 512 · máx. 100 KB",
  },
  imessage: {
    name: "iMessage",
    format: "png",
    size: 408,
    limit: 500,
    note: "PNG · 408 × 408 · máx. 500 KB",
  },
  signal: {
    name: "Signal",
    format: "webp",
    size: 512,
    limit: 300,
    note: "WebP · 512 × 512 · máx. 300 KB",
  },
  telegram: {
    name: "Telegram",
    format: "png",
    size: 512,
    limit: 512,
    note: "PNG · 512 × 512 · máx. 512 KB",
  },
};
