import assert from "node:assert/strict";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import worldCapitals from "../data/world-capitals.json" with { type: "json" };

const outputRoot = path.resolve("dist/public");
const imageRoot = path.join(outputRoot, "images");
const imageFiles = (await readdir(imageRoot, { withFileTypes: true }))
  .filter((entry) => entry.isFile() && /\.(?:jpe?g|png|webp|avif)$/i.test(entry.name))
  .map((entry) => entry.name);

const normalize = (value) => String(value || "")
  .toLowerCase()
  .normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]/g, "");

const extensionRank = (filename) => ({
  ".jpg": 0, ".jpeg": 1, ".png": 2, ".webp": 3, ".avif": 4,
}[path.extname(filename).toLowerCase()] ?? 9);
const byName = new Map();
for (const filename of imageFiles) {
  const key = normalize(filename.replace(/\\.[^.]+$/, ""));
  const current = byName.get(key);
  if (!current || extensionRank(filename) < extensionRank(current)) byName.set(key, filename);
}

let linked = 0;
let discoverable = 0;
for (const capital of worldCapitals) {
  const matchingPhoto = byName.get(normalize(capital.slug))
    || byName.get(normalize(capital.englishName));

  if (matchingPhoto) {
    const expected = "/meteo-dz/images/" + matchingPhoto;
    assert.equal(
      capital.countryImages,
      expected,
      "Uploaded capital photo must be linked using the GitHub Pages base path: " + capital.englishName,
    );
    discoverable += 1;
  }

  if (!capital.countryImages) continue;
  assert.ok(
    capital.countryImages.startsWith("/meteo-dz/images/"),
    "Capital image must use the GitHub Pages image prefix: " + capital.englishName,
  );
  const filename = capital.countryImages.slice("/meteo-dz/images/".length);
  assert.ok(filename && !filename.includes("/") && !filename.includes("\\"),
    "Capital image path must point to a filename inside images/: " + capital.englishName);
  await stat(path.join(imageRoot, filename));
  linked += 1;
}

assert.equal(worldCapitals.length, 195, "World capital catalog count changed unexpectedly");
assert.equal(linked, discoverable, "Every matching uploaded capital photo must be linked exactly once");
console.log("Verified " + linked + " world-capital image paths against published files (" + imageFiles.length + " images available).");
