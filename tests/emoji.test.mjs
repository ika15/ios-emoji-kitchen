import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  artFilename,
  artUrl,
  findEmoji,
  isOfficial,
  normalizeId,
  pairKey,
  searchEmojis,
} from "../src/lib/emoji.js";

const catalog = JSON.parse(fs.readFileSync("public/data/catalog.json", "utf8"));

test("the complete local catalog is present", () => {
  assert.equal(catalog.kitchenCount, 618);
  assert.equal(catalog.pairs.length, 144345);
  assert.ok(catalog.emojis.length >= 1900);
  assert.ok(catalog.art.length >= 4000);
});

test("pair lookup is order independent and preserves variation selectors", () => {
  assert.equal(pairKey("1f525", "1f431"), "1f431|1f525");
  assert.equal(normalizeId("2764-FE0F"), "2764");
  assert.equal(findEmoji(catalog, "2764").id, "2764-fe0f");
});

test("original artwork is bundled for popular combinations", () => {
  assert.equal(artFilename(catalog, "1f431", "1f525"), "1f431_1f525.png");
  assert.equal(artUrl(catalog, "1f525", "1f431"), "/art/1f431_1f525.png");
  assert.equal(isOfficial(catalog, "1f431", "1f525"), true);
  assert.equal(isOfficial(catalog, "1f431", "1f1e6"), false);
});

test("Spanish search is accent-insensitive and includes keyword aliases", () => {
  assert.ok(searchEmojis(catalog, "gato").some((item) => item.id === "1f431"));
  assert.ok(
    searchEmojis(catalog, "corazon").some((item) => item.id === "2764-fe0f"),
  );
  assert.ok(searchEmojis(catalog, "fire").some((item) => item.id === "1f525"));
  assert.equal(searchEmojis(catalog, "not-a-real-emoji-xyz").length, 0);
});

test("categories filter the full Unicode list", () => {
  assert.ok(
    searchEmojis(catalog, "", "animals").every(
      (item) => item.category === "animals",
    ),
  );
  assert.ok(searchEmojis(catalog, "", "flags").length > 200);
});
