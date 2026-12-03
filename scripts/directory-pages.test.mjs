import test from "node:test";
import assert from "node:assert/strict";
import { buildPlaceCatalog } from "./place-catalog.mjs";
import {
  buildDirectoryCollections,
  buildHomepageData,
  renderDirectoryLinks,
  renderHomepageDirectoryLinks,
} from "./directory-pages.mjs";

const root = "https://imadtbn.github.io/meteo-dz/";

test("all five directory collections cover the canonical place catalog", () => {
  const places = buildPlaceCatalog();
  const collections = buildDirectoryCollections(places, root);
  const expected = {
    weather: 69,
    wilayas: 69,
    communes: 1609,
    "arab-capitals": 22,
    "world-capitals": 195,
  };
  assert.equal(collections.length, 5);
  for (const collection of collections) {
    assert.equal(collection.items.length, expected[collection.slug], collection.slug + " item count");
    assert.equal(collection.structuredData["@graph"].find((node) => node["@type"] === "ItemList").numberOfItems, expected[collection.slug]);
    const urls = collection.items.map((item) => item.url);
    assert.equal(new Set(urls).size, urls.length, collection.slug + " duplicate URLs");
    assert.ok(urls.every((url) => url.startsWith(root)), collection.slug + " absolute URLs");
  }
});

test("every canonical place route appears in its matching directory links and ItemList", () => {
  const places = buildPlaceCatalog();
  const collections = buildDirectoryCollections(places, root);
  const expectedKinds = {
    wilayas: "wilaya",
    communes: "commune",
    "arab-capitals": "arab-capital",
    "world-capitals": "world-capital",
  };
  for (const [slug, kind] of Object.entries(expectedKinds)) {
    const collection = collections.find((item) => item.slug === slug);
    const expectedUrls = places.filter((place) => place.kind === kind)
      .map((place) => root + place.canonicalPath + "/");
    assert.deepEqual(collection.items.map((item) => item.url), expectedUrls);
    const html = renderDirectoryLinks(collection);
    assert.equal((html.match(/<a href=/g) || []).length, expectedUrls.length, slug + " HTML anchor count");
    for (const url of expectedUrls) assert.ok(html.includes('href="' + url + '"'), slug + " missing " + url);
  }
});

test("weather directory targets all 69 canonical wilaya pages", () => {
  const places = buildPlaceCatalog();
  const weather = buildDirectoryCollections(places, root).find((item) => item.slug === "weather");
  const wilayas = places.filter((place) => place.kind === "wilaya").map((place) => root + place.canonicalPath + "/");
  assert.deepEqual(weather.items.map((item) => item.url), wilayas);
});

test("homepage exposes all five directories in HTML and connected JSON-LD", () => {
  const collections = buildDirectoryCollections(buildPlaceCatalog(), root);
  const html = renderHomepageDirectoryLinks(collections);
  const schema = buildHomepageData(root, collections);
  assert.equal((html.match(/<a href=/g) || []).length, 5);
  const directoryList = schema["@graph"].find((node) => node["@type"] === "ItemList");
  assert.equal(directoryList.numberOfItems, 5);
  assert.ok(directoryList.itemListElement.every((entry) => entry.item["@id"] === entry.item.url + "#webpage"));
  assert.equal(schema["@graph"].find((node) => node["@type"] === "WebPage").mainEntity["@id"], root + "#directory-list");
  for (const collection of collections) assert.ok(html.includes('href="' + collection.url + '"'));
});
