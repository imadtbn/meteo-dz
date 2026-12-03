/**
 * Canonical directory-page data shared by prerendered HTML and JSON-LD.
 * Every place URL comes directly from buildPlaceCatalog(). No slug generation.
 */
import {
  buildWebsiteSchema,
  buildWebPageSchema,
  buildItemListSchema,
  buildCollectionSchema,
} from "./structured-data.mjs";

const DIRECTORY_DEFINITIONS = [
  {
    slug: "weather",
    name: "دليل الطقس في الجزائر",
    description: "استعرض صفحات الطقس المستقلة لجميع الولايات الجزائرية.",
    kind: "wilaya",
    listName: "صفحات الطقس في الولايات الجزائرية",
  },
  {
    slug: "wilayas",
    name: "ولايات الجزائر الـ69",
    description: "دليل جميع الولايات الجزائرية مع روابط طقس ثابتة.",
    kind: "wilaya",
    listName: "قائمة الولايات الجزائرية",
  },
  {
    slug: "communes",
    name: "دليل البلديات الجزائرية",
    description: "دليل بحث شامل لجميع البلديات الجزائرية مع صفحات طقس مستقلة لكل بلدية.",
    kind: "commune",
    listName: "قائمة البلديات الجزائرية",
  },
  {
    slug: "arab-capitals",
    name: "طقس عواصم الدول العربية",
    description: "دليل طقس عواصم الدول العربية وصفحات مستقلة لكل عاصمة.",
    kind: "arab-capital",
    listName: "قائمة العواصم العربية",
  },
  {
    slug: "world-capitals",
    name: "طقس عواصم العالم",
    description: "دليل الطقس في عواصم الدول حول العالم مع صفحات جغرافية مستقلة.",
    kind: "world-capital",
    listName: "قائمة عواصم العالم",
  },
];

const escapeHtml = (value = "") => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

const absolute = (root, path = "") => root + path.replace(/^\/+/, "");

export function buildDirectoryCollections(places, siteRoot) {
  if (!Array.isArray(places) || !siteRoot) throw new TypeError("places and siteRoot are required");
  return DIRECTORY_DEFINITIONS.map((definition) => {
    const selected = places.filter((place) => place.kind === definition.kind);
    const items = selected.map((place) => ({
      name: place.displayName,
      url: absolute(siteRoot, place.canonicalPath + "/"),
      country: definition.kind === "arab-capital" || definition.kind === "world-capital" ? place.country : "",
    }));
    const url = absolute(siteRoot, definition.slug + "/");
    const breadcrumbItems = [
      { name: "الرئيسية", url: siteRoot },
      { name: definition.name, url },
    ];
    const structuredData = buildCollectionSchema({
      url,
      siteRoot,
      name: definition.name,
      description: definition.description,
      items,
      numberOfItems: items.length,
      breadcrumbId: url + "#breadcrumb",
      breadcrumbItems,
    });
    return {
      ...definition,
      url,
      items,
      structuredData,
    };
  });
}

export function buildHomepageData(siteRoot, collections) {
  if (!siteRoot || !Array.isArray(collections)) throw new TypeError("siteRoot and collections are required");
  const url = siteRoot;
  const website = buildWebsiteSchema({ siteRoot });
  const listId = url + "#directory-list";
  const page = buildWebPageSchema({
    url,
    name: "الطقس الجزائري والعالمي — مرصد الأطلس",
    description: "حالة الطقس وتوقعات الأيام القادمة في الولايات والبلديات الجزائرية وعواصم الدول العربية والعالمية.",
    websiteId: website["@id"],
    mainEntityId: listId,
    pageType: "WebPage",
  });
  const list = buildItemListSchema({
    id: listId,
    name: "أدلة الطقس والجغرافيا",
    itemType: "CollectionPage",
    items: collections.map((collection) => ({ name: collection.name, url: collection.url })),
  });
  return { "@context": "https://schema.org", "@graph": [website, page, list] };
}

export function renderDirectoryLinks(collection, { heading = collection.listName } = {}) {
  const links = collection.items.map((item) =>
    '<li><a href="' + escapeHtml(item.url) + '">' + escapeHtml(item.name) + '</a>' +
    (item.country ? ' — ' + escapeHtml(item.country) : "") + "</li>",
  ).join("");
  return '<section aria-label="' + escapeHtml(heading) + '"><h2>' + escapeHtml(heading) +
    '</h2><ul>' + links + "</ul></section>";
}

export function renderHomepageDirectoryLinks(collections) {
  const links = collections.map((collection) =>
    '<li><a href="' + escapeHtml(collection.url) + '">' + escapeHtml(collection.name) + "</a></li>",
  ).join("");
  return '<nav aria-label="أدلة الطقس"><h2>استكشف أدلة الطقس</h2><ul>' + links + "</ul></nav>";
}
