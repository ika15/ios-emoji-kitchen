import { artUrl, findEmoji, getSprite } from "./emoji.js";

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
  const emojis = ids.map((id) => findEmoji(catalog, id)).filter(Boolean);
  let base = null;
  let baseIndices = [];
  let kind = "local";
  if (style === "android" && ids.length >= 2) {
    for (let i = 0; i < ids.length && !base; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const url = artUrl(catalog, ids[i], ids[j], imported);
        if (url) {
          try {
            base = await loadImage(url);
            baseIndices = [i, j];
            kind = ids.length === 2 ? "original" : "mixed";
            break;
          } catch {
            /* Fall back to local composition. */
          }
        }
      }
    }
  }
  if (base) {
    const baseSize = ids.length === 2 ? 480 : 390;
    const x = ids.length === 2 ? 256 : 238;
    const y = ids.length === 2 ? 256 : 268;
    ctx.drawImage(base, x - baseSize / 2, y - baseSize / 2, baseSize, baseSize);
  } else if (ids.length === 1) {
    await drawEmoji(ctx, emojis[0], style, 256, 256, 360);
  } else if (ids.length === 2) {
    await drawEmoji(ctx, emojis[0], style, 210, 235, 330);
    await drawEmoji(ctx, emojis[1], style, 342, 340, 240);
  } else {
    const positions = [
      [225, 255, 320],
      [355, 155, 190],
      [360, 360, 190],
      [120, 115, 150],
      [115, 390, 150],
      [255, 405, 140],
      [400, 255, 140],
      [255, 105, 140],
    ];
    for (let i = 0; i < Math.min(emojis.length, positions.length); i++) {
      const [x, y, size] = positions[i];
      await drawEmoji(ctx, emojis[i], style, x, y, size);
    }
  }
  if (base && ids.length > 2) {
    const extras = ids.filter((_, index) => !baseIndices.includes(index));
    const positions = [
      [395, 125],
      [395, 390],
      [115, 115],
      [110, 395],
      [255, 100],
      [255, 410],
    ];
    for (let i = 0; i < extras.length; i++) {
      const position =
        extras[i] === "1f451" ? [270, 115] : positions[i % positions.length];
      const [x, y] = position;
      await drawEmoji(
        ctx,
        findEmoji(catalog, extras[i]),
        style,
        x,
        y,
        extras.length > 3 ? 125 : 160,
      );
    }
  }
  if (outline)
    return { canvas: addOutline(canvas, Math.max(4, 8 * scale)), kind };
  return { canvas, kind };
}

export async function canvasBlob(
  canvas,
  format = "png",
  quality = 0.95,
  limit = Infinity,
) {
  const mime = format === "webp" ? "image/webp" : "image/png";
  let blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, mime, quality),
  );
  if (!blob) throw new Error("No se pudo crear la imagen.");
  if (blob.type !== mime && format === "webp")
    throw new Error("Este navegador no admite WebP. Usa PNG.");
  if (format === "webp" && blob.size > limit * 1024) {
    for (let q = quality - 0.1; q >= 0.4; q -= 0.1) {
      blob = await new Promise((resolve) => canvas.toBlob(resolve, mime, q));
      if (blob.size <= limit * 1024) break;
    }
  }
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
