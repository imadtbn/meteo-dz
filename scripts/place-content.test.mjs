import { describe, expect, it } from "vitest";
import { buildPlaceContent, distanceKm } from "./place-content.mjs";

const places = [
  { kind: "wilaya", slug: "batna", displayName: "باتنة", administrativeCode: "05", region: "الأوراس", phoneCode: "033", latitude: 35.3215, longitude: 6.1067 },
  { kind: "commune", slug: "batna-batna", displayName: "باتنة", wilayaSlug: "batna", postCode: "05001", latitude: 35.555, longitude: 6.174, locations: [{ id: "1" }] },
  { kind: "commune", slug: "barika-batna", displayName: "بريكة", wilayaSlug: "batna", postCode: "05002", latitude: 35.389, longitude: 5.365, locations: [{ id: "2" }, { id: "3" }] },
  { kind: "commune", slug: "oran-oran", displayName: "وهران", wilayaSlug: "oran", latitude: 35.6969, longitude: -0.6331, locations: [{ id: "4" }] },
];

describe("place-specific geographic content", () => {
  it("builds wilaya copy from its real region, code, phone prefix and child records", () => {
    const content = buildPlaceContent(places[0], places);
    expect(content.paragraphs.join(" ")).toContain("الأوراس");
    expect(content.facts).toContain("الرمز الإداري: 05");
    expect(content.facts).toContain("مفتاح الهاتف: 033");
    expect(content.facts).toContain("عدد صفحات البلديات التابعة: 2");
    expect(content.facts).toContain("عدد سجلات المواقع البلدية: 3");
  });

  it("builds commune copy with its parent, postal code and independent locations", () => {
    const content = buildPlaceContent(places[1], places);
    expect(content.parent.slug).toBe("batna");
    expect(content.facts).toContain("الرمز البريدي: 05001");
    expect(content.facts).toContain("عدد سجلات المواقع والإحداثيات: 1");
  });

  it("links to nearest communes in the same wilaya using approximate coordinate distance", () => {
    const content = buildPlaceContent(places[1], places);
    expect(content.nearby.map((item) => item.slug)).toEqual(["barika-batna"]);
    expect(content.nearby[0].distanceKm).toBeGreaterThan(0);
    expect(content.nearby.some((item) => item.slug === "oran-oran")).toBe(false);
  });

  it("calculates geographic distance without claiming road distance", () => {
    expect(distanceKm({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 })).toBeCloseTo(111.2, 0);
  });

  it("fails when a commune has no canonical parent wilaya", () => {
    expect(() => buildPlaceContent({ ...places[1], wilayaSlug: "missing" }, places)).toThrow(/Missing parent wilaya/);
  });
});
