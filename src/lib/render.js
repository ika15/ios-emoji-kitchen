import { artUrl, findEmoji, getSprite, pairChain } from "./emoji.js";

const imageCache = new Map();

export function loadImage(url) {
  if (!url) return Promise.reject(new Error("Missing image"));
  if (imageCache.has(url)) return imageCache.get(url);
  const promise = new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => {
      imageCache.delete(url);
      reject(new Error(`No se pudo cargar ${url}`));
    };
    image.src = url;
  });
  imageCache.set(url, promise);
  return promise;
}

export async function drawEmoji(ctx, emoji, style, x, y, size) {
  if (!emoji) return;
  const hires = getSprite(emoji, style, true);
  const grid = getSprite(emoji, style, false);
  const sprite = hires || grid;
  if (sprite) {
    const [sheet, col, row] = sprite;
    const tile = hires ? 160 : 64;
    const prefix = hires ? "hires" : "grid";
    const folder = style === "ios" ? "apple" : "google";
    try {
      const image = await loadImage(
        `/sprites/${folder}/${prefix}-${sheet}.webp`,
      );
      ctx.drawImage(
        image,
        col * tile,
        row * tile,
        tile,
        tile,
        x - size / 2,
        y - size / 2,
        size,
        size,
      );
      return;
    } catch {
      /* Use the native glyph if a local sprite is unavailable. */
    }
  }
  ctx.save();
  ctx.font = `${size * 0.86}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(emoji.emoji, x, y + size * 0.04);
  ctx.restore();
}

/**
 * Draw one pair. Android uses a bundled Gboard illustration when available;
 * iOS and missing Android artwork use the selected local emoji sprites.
 */
async function drawPair(ctx, ids, style, catalog, imported, x, y, size) {
  const [leftId, rightId] = ids;
  const url = style === "android" ? artUrl(catalog, leftId, rightId, imported) : null;
  if (url) {
    try {
      const image = await loadImage(url);
      ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
      return { source: "official", url };
    } catch {
      /* Fall back to the local pair composition. */
    }
  }
  const left = findEmoji(catalog, leftId);
  const right = findEmoji(catalog, rightId);
  await drawEmoji(ctx, left, style, x - size * 0.16, y - size * 0.08, size * 0.72);
  await drawEmoji(ctx, right, style, x + size * 0.20, y + size * 0.18, size * 0.52);
  return { source: "local", url: null };
}

function addOutline(canvas, radius = 8) {
  const outlined = document.createElement("canvas");
  outlined.width = canvas.width;
  outlined.height = canvas.height;
  const ctx = outlined.getContext("2d");
  ctx.shadowColor = "#ffffff";
  ctx.shadowBlur = 0;
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    ctx.shadowOffsetX = Math.cos(angle) * radius;
    ctx.shadowOffsetY = Math.sin(angle) * radius;
    ctx.drawImage(canvas, 0, 0);
  }
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.shadowColor = "transparent";
  ctx.drawImage(canvas, 0, 0);
  return outlined;
}

export async function renderSticker({
  ids,
  style = "android",
  catalog,
  imported = {},
  size = 512,
  transparent = true,
  outline = false,
}) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const scale = size / 512;
  ctx.scale(scale, scale);
  if (!transparent) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 512, 512);
  }
  if (!ids.length) return { canvas, kind: "empty" };

  if (ids.length === 1) {
    await drawEmoji(ctx, findEmoji(catalog, ids[0]), style, 256, 256, 360);
    return outline
      ? { canvas: addOutline(canvas, Math.max(4, 8 * scale)), kind: "local" }
      : { canvas, kind: "local" };
  }

  if (ids.length === 2) {
    const pair = await drawPair(
      ctx,
      ids,
      style,
      catalog,
      imported,
      256,
      256,
      480,
    );
    const kind = pair.source === "official" ? "original" : "local";
    return outline
      ? { canvas: addOutline(canvas, Math.max(4, 8 * scale)), kind }
      : { canvas, kind };
  }

  // Gboard does not publish official artwork for arbitrary multi-emoji
  // combinations. Render adjacent pairs as links, using real Gboard artwork
  // for each Android link that is bundled and local sprites otherwise.
  const links = pairChain(ids);
  const baseSize = ids.length === 3 ? 330 : ids.length === 4 ? 280 : 250;
  const linkSize = ids.length > 5 ? 120 : ids.length === 4 ? 150 : 170;
  const positions = [
    [190, 280],
    [390, 125],
    [390, 390],
    [110, 110],
    [105, 395],
    [255, 90],
    [255, 430],
  ];
  let officialPairs = 0;
  for (let index = 0; index < links.length; index++) {
    const [x, y] = positions[index];
    const pair = await drawPair(
      ctx,
      links[index],
      style,
      catalog,
      imported,
      x,
      y,
      index === 0 ? baseSize : linkSize,
    );
    if (pair.source === "official") officialPairs += 1;
  }
  const result = {
    canvas,
    kind: "chain",
    pairCount: links.length,
    officialPairs,
  };
  return outline
    ? { ...result, canvas: addOutline(canvas, Math.max(4, 8 * scale)) }
    : result;
}

export async function canvasBlob(
  canvas,
  format = "png",
  quality = 0.95,
  limit = Infinity,
) {
  const mime = format === "webp" ? "image/webp" : "image/png";
  const toBlob = (value) =>
    new Promise((resolve) => canvas.toBlob(resolve, mime, value));
  let blob = await toBlob(quality);
  if (!blob) throw new Error("No se pudo crear la imagen.");
  if (blob.type !== mime)
    throw new Error(
      format === "webp"
        ? "Este navegador no admite WebP. Usa PNG."
        : "No se pudo crear un PNG válido.",
    );
  if (format === "webp" && blob.size > limit * 1024) {
    for (let q = quality - 0.1; q >= 0.1; q -= 0.1) {
      blob = await toBlob(Math.max(0.1, q));
      if (!blob) throw new Error("No se pudo crear la imagen.");
      if (blob.size <= limit * 1024) break;
    }
  }
  if (blob.size > limit * 1024)
    throw new Error(
      `La imagen supera el límite de ${limit} KB para este perfil. Prueba otro formato o reduces la calidad.`,
    );
  return blob;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function stickerFilename(ids, catalog, format) {
  const names = ids
    .map((id) => findEmoji(catalog, id)?.name || id)
    .map((name) =>
      name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
    );
  return `emoji-kitchen-${names.join("-") || "sticker"}.${format}`;
}
