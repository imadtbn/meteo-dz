import test from "node:test";
import assert from "node:assert/strict";
import { buildPlaceContent, distanceKm } from "./place-content.mjs";

const places = [
  { kind: "wilaya", slug: "batna", displayName: "باتنة", administrativeCode: "05", region: "الأوراس", phoneCode: "033", latitude: 35.3215, longitude: 6.1067 },
  { kind: "commune", slug: "batna-batna", displayName: "باتنة", wilayaSlug: "batna", postCode: "05001", latitude: 35.555, longitude: 6.174, locations: [{ id: "1" }] },
  { kind: "commune", slug: "barika-batna", displayName: "بريكة", wilayaSlug: "batna", postCode: "05002", latitude: 35.389, longitude: 5.365, locations: [{ id: "2" }, { id: "3" }] },
  { kind: "commune", slug: "oran-oran", displayName: "وهران", wilayaSlug: "oran", latitude: 35.6969, longitude: -0.6331, locations: [{ id: "4" }] },
];

test("wilaya content uses source region, administrative code, phone prefix and child counts", () => {
  const content = buildPlaceContent(places[0], places);
  assert.ok(content.paragraphs.join(" ").includes("الأوراس"));
  assert.ok(content.facts.includes("الرمز الإداري: 05"));
  assert.ok(content.facts.includes("مفتاح الهاتف: 033"));
  assert.ok(content.facts.includes("عدد صفحات البلديات التابعة: 2"));
  assert.ok(content.facts.includes("عدد سجلات المواقع البلدية: 3"));
});

test("commune content links its parent and retains postal and coordinate records", () => {
  const content = buildPlaceContent(places[1], places);
  assert.equal(content.parent.slug, "batna");
  assert.ok(content.facts.includes("الرمز البريدي: 05001"));
  assert.ok(content.facts.includes("عدد سجلات المواقع والإحداثيات: 1"));
});

test("commune related links are the nearest records within the same wilaya", () => {
  const content = buildPlaceContent(places[1], places);
  assert.deepEqual(content.nearby.map((item) => item.slug), ["barika-batna"]);
  assert.ok(content.nearby[0].distanceKm > 0);
  assert.ok(content.nearby.every((item) => item.wilayaSlug === "batna"));
});

test("distance uses geographic coordinates", () => {
  assert.ok(Math.abs(distanceKm({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 }) - 111.2) < 1);
});

test("communes without a canonical parent wilaya fail fast", () => {
  assert.throws(() => buildPlaceContent({ ...places[1], wilayaSlug: "missing" }, places), /Missing parent wilaya/);
});
