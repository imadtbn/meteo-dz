import test from "node:test";
import assert from "node:assert/strict";
import {
  buildWebsiteSchema, buildWebPageSchema, buildBreadcrumbSchema,
  buildItemListSchema, buildCollectionSchema, buildPlaceSchema,
  mergeStructuredData, serializeJsonLd,
} from "./structured-data.mjs";

const root = "https://imadtbn.github.io/meteo-dz/";
const place = {
  kind: "commune", displayName: "عين البيضاء", englishName: "Ain Beida",
  countryCode: "DZ", country: "الجزائر", region: "أم البواقي",
  wilayaSlug: "oum-el-bouaghi", latitude: 35.796, longitude: 7.392,
};

test("website and page nodes use stable canonical identifiers", () => {
  const website = buildWebsiteSchema({ siteRoot: root });
  const page = buildWebPageSchema({
    url: root + "wilayas/", name: "ولايات الجزائر",
    websiteId: website["@id"], pageType: "CollectionPage",
  });
  assert.equal(website["@id"], root + "#website");
  assert.equal(page["@type"], "CollectionPage");
  assert.equal(page.isPartOf["@id"], website["@id"]);
});

test("breadcrumbs preserve ordered canonical URLs", () => {
  const breadcrumb = buildBreadcrumbSchema({
    id: root + "communes/ain-beida-oum-el-bouaghi/#breadcrumb",
    items: [{ name: "الرئيسية", url: root }, { name: "البلديات", url: root + "communes/" }],
  });
  assert.deepEqual(breadcrumb.itemListElement.map((x) => x.position), [1, 2]);
  assert.equal(breadcrumb.itemListElement[1].item, root + "communes/");
});

test("ItemList uses explicit canonical URLs and stable positions", () => {
  const list = buildItemListSchema({
    id: root + "wilayas/#itemlist", name: "ولايات الجزائر",
    items: [{ name: "الجزائر", url: root + "wilayas/algiers/" }],
    itemType: "Place",
  });
  assert.equal(list.numberOfItems, 1);
  assert.equal(list.itemListElement[0].item["@id"], root + "wilayas/algiers/#place");
});

test("collection graph links CollectionPage to ItemList and WebSite", () => {
  const graph = buildCollectionSchema({
    url: root + "wilayas/", siteRoot: root, name: "ولايات الجزائر",
    items: [{ name: "الجزائر", url: root + "wilayas/algiers/" }],
  });
  assert.equal(graph["@graph"][0]["@type"], "WebSite");
  assert.equal(graph["@graph"][1]["@type"], "CollectionPage");
  assert.equal(graph["@graph"][1].mainEntity["@id"], graph["@graph"][2]["@id"]);
  assert.equal(graph["@graph"][1].isPartOf["@id"], graph["@graph"][0]["@id"]);
});

test("place graph retains Place, PostalAddress, GeoCoordinates and breadcrumb data", () => {
  const graph = buildPlaceSchema({
    canonicalUrl: root + "communes/ain-beida-oum-el-bouaghi/",
    siteRoot: root, place, directoryPath: "communes/", directoryLabel: "دليل البلديات",
  });
  const placeNode = graph["@graph"].find((node) => node["@type"] === "Place");
  assert.equal(placeNode.name, place.displayName);
  assert.equal(placeNode.address.addressCountry, "DZ");
  assert.deepEqual(placeNode.geo, { "@type": "GeoCoordinates", latitude: place.latitude, longitude: place.longitude });
  assert.equal(placeNode.containedInPlace["@id"], root + "wilayas/" + place.wilayaSlug + "/#place");
  const parent = graph["@graph"].find((node) => node["@id"] === placeNode.containedInPlace["@id"]);
  assert.equal(parent["@type"], "AdministrativeArea");
  assert.equal(parent.containedInPlace["@id"], root + "#country-dz");
  assert.equal(graph["@graph"].find((node) => node["@type"] === "Country").name, "الجزائر");
  assert.equal(graph["@graph"].find((node) => node["@type"] === "BreadcrumbList").itemListElement.length, 4);
});

test("merge preserves existing nodes and never overwrites an existing @id", () => {
  const legacyPlace = { "@type": "Place", "@id": root + "x/#place", name: "Legacy", geo: { latitude: 1, longitude: 2 } };
  const legacyPage = { "@type": "WebPage", "@id": root + "x/#webpage", mainEntity: { "@id": legacyPlace["@id"] } };
  const additions = { "@graph": [
    { "@type": "Place", "@id": legacyPlace["@id"], name: "Replacement" },
    { "@type": "BreadcrumbList", "@id": root + "x/#breadcrumb", itemListElement: [] },
  ] };
  const merged = mergeStructuredData({ "@graph": [legacyPage, legacyPlace] }, additions);
  assert.deepEqual(merged["@graph"][0], legacyPage);
  assert.deepEqual(merged["@graph"][1], legacyPlace);
  assert.equal(merged["@graph"].length, 3);
});

test("serialized JSON-LD is valid JSON and escapes script-closing characters", () => {
  const serialized = serializeJsonLd({ "@context": "https://schema.org", name: "</script>" });
  assert.equal(JSON.parse(serialized).name, "</script>");
  assert.ok(!serialized.includes("</script>"));
});

test("invalid coordinates and incomplete list entries fail fast", () => {
  assert.throws(() => buildPlaceSchema({
    canonicalUrl: root + "x/", siteRoot: root, place: { ...place, latitude: 999 },
  }), /valid geographic coordinates/);
  assert.throws(() => buildItemListSchema({ id: root + "#list", name: "x", items: [{ name: "missing url" }] }), /canonical URL/);
});

test("wilaya and capital places connect to their country entities", () => {
  const wilaya = buildPlaceSchema({
    canonicalUrl: root + "wilayas/adrar/", siteRoot: root,
    place: { kind: "wilaya", displayName: "أدرار", country: "الجزائر", countryCode: "DZ", latitude: 27.87, longitude: -0.29 },
    directoryPath: "wilayas/", directoryLabel: "ولايات الجزائر",
    parentCountry: { name: "الجزائر", code: "DZ" },
  });
  const wilayaNode = wilaya["@graph"].find((node) => node["@id"] === root + "wilayas/adrar/#place");
  assert.deepEqual(wilayaNode["@type"], ["Place", "AdministrativeArea"]);
  assert.equal(wilayaNode.containedInPlace["@id"], root + "#country-dz");

  const capital = buildPlaceSchema({
    canonicalUrl: root + "world-capitals/dakar/", siteRoot: root,
    place: { kind: "world-capital", displayName: "داكار", country: "السنغال", countryCode: "SN", latitude: 14.7167, longitude: -17.4677 },
    directoryPath: "world-capitals/", directoryLabel: "عواصم العالم",
    parentCountry: { name: "السنغال", code: "SN" },
  });
  const capitalNode = capital["@graph"].find((node) => node["@id"] === root + "world-capitals/dakar/#place");
  assert.equal(capitalNode.containedInPlace["@id"], root + "#country-sn");
  assert.equal(capital["@graph"].find((node) => node["@type"] === "Country").name, "السنغال");
});

test("wilaya schema lists every canonical child commune and reuses page/place identifiers", async () => {
  const { buildWilayaContentsSchema } = await import("./structured-data.mjs");
  const wilaya = {
    kind: "wilaya", slug: "batna", displayName: "باتنة",
    canonicalPath: "wilayas/batna",
  };
  const communes = [
    { kind: "commune", slug: "batna-batna", wilayaSlug: "batna", displayName: "باتنة", canonicalPath: "communes/batna-batna" },
    { kind: "commune", slug: "barika-batna", wilayaSlug: "batna", displayName: "بريكة", canonicalPath: "communes/barika-batna" },
    { kind: "commune", slug: "oran-oran", wilayaSlug: "oran", displayName: "وهران", canonicalPath: "communes/oran-oran" },
  ];
  const result = buildWilayaContentsSchema({ wilaya, communes, siteRoot: root });
  assert.equal(result.itemList["@type"], "ItemList");
  assert.equal(result.itemList["@id"], root + "wilayas/batna/#communes");
  assert.equal(result.itemList.numberOfItems, 2);
  assert.deepEqual(
    result.itemList.itemListElement.map((entry) => entry.item["@id"]),
    [root + "communes/batna-batna/#webpage", root + "communes/barika-batna/#webpage"],
  );
  assert.deepEqual(result.hasPart, [
    { "@id": root + "communes/batna-batna/#webpage" },
    { "@id": root + "communes/barika-batna/#webpage" },
  ]);
  assert.deepEqual(result.containsPlace, [
    { "@id": root + "communes/batna-batna/#place" },
    { "@id": root + "communes/barika-batna/#place" },
  ]);
});

test("wilaya child schema rejects missing source records and non-wilaya parents", async () => {
  const { buildWilayaContentsSchema } = await import("./structured-data.mjs");
  assert.throws(() => buildWilayaContentsSchema({
    wilaya: { kind: "commune", slug: "batna", canonicalPath: "communes/batna", displayName: "باتنة" },
    communes: [], siteRoot: root,
  }), /canonical wilaya/);
});
