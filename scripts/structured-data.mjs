/**
 * Shared Schema.org JSON-LD builders.
 *
 * This module is intentionally data-source agnostic: callers must pass canonical
 * URLs and records from the existing place catalog. It never creates slugs.
 */
const SCHEMA_CONTEXT = "https://schema.org";

const clean = (value) => value === undefined || value === null || value === "" ? undefined : value;
const absoluteUrl = (value, siteRoot) => {
  if (!value) return undefined;
  try { return new URL(value, siteRoot).href; }
  catch { throw new TypeError("Invalid structured-data URL: " + value); }
};

export function buildWebsiteSchema({ siteRoot, name = "مرصد الأطلس للطقس", language = "ar-DZ" }) {
  const url = absoluteUrl(siteRoot, siteRoot);
  if (!url) throw new TypeError("siteRoot is required");
  return {
    "@type": "WebSite",
    "@id": url + "#website",
    name,
    url,
    inLanguage: language,
  };
}

export function buildWebPageSchema({
  url, name, description, language = "ar-DZ", websiteId,
  pageType = "WebPage", primaryImage, mainEntityId, breadcrumbId,
}) {
  const canonical = absoluteUrl(url, url);
  if (!canonical || !name) throw new TypeError("A canonical URL and page name are required");
  return {
    "@type": pageType,
    "@id": canonical + "#webpage",
    url: canonical,
    name,
    description: clean(description),
    inLanguage: language,
    isPartOf: websiteId ? { "@id": websiteId } : undefined,
    primaryImageOfPage: primaryImage ? { "@type": "ImageObject", contentUrl: absoluteUrl(primaryImage, canonical) } : undefined,
    mainEntity: mainEntityId ? { "@id": mainEntityId } : undefined,
    breadcrumb: breadcrumbId ? { "@id": breadcrumbId } : undefined,
  };
}

export function buildBreadcrumbSchema({ id, items }) {
  if (!id || !Array.isArray(items) || items.length === 0) throw new TypeError("Breadcrumb id and non-empty items are required");
  return {
    "@type": "BreadcrumbList",
    "@id": id,
    itemListElement: items.map((entry, index) => {
      if (!entry?.name || !entry?.url) throw new TypeError("Each breadcrumb requires a name and URL");
      return {
        "@type": "ListItem",
        position: index + 1,
        name: entry.name,
        item: absoluteUrl(entry.url, entry.url),
      };
    }),
  };
}

export function buildItemListSchema({ id, name, items, itemType = "Thing", numberOfItems }) {
  if (!id || !name || !Array.isArray(items)) throw new TypeError("ItemList id, name and items are required");
  const elements = items.map((entry, index) => {
    const url = absoluteUrl(entry?.url, entry?.url);
    if (!url || !entry?.name) throw new TypeError("Each ItemList entry requires a name and canonical URL");
    return {
      "@type": "ListItem",
      position: index + 1,
      item: { "@type": itemType, "@id": url + "#" + (itemType === "Place" ? "place" : ["WebPage", "CollectionPage"].includes(itemType) ? "webpage" : "item"), name: entry.name, url },
    };
  });
  return {
    "@type": "ItemList",
    "@id": id,
    name,
    numberOfItems: Number.isInteger(numberOfItems) ? numberOfItems : elements.length,
    itemListElement: elements,
  };
}

export function buildCollectionSchema({
  url, name, description, items, language = "ar-DZ", siteRoot,
  websiteId, itemListId, breadcrumbId, breadcrumbItems, numberOfItems,
}) {
  const canonical = absoluteUrl(url, siteRoot || url);
  const root = absoluteUrl(siteRoot || url, siteRoot || url);
  const website = websiteId || root + "#website";
  const listId = itemListId || canonical + "#itemlist";
  const page = buildWebPageSchema({
    url: canonical, name, description, language, websiteId: website,
    pageType: "CollectionPage", mainEntityId: listId, breadcrumbId,
  });
  const websiteNode = buildWebsiteSchema({ siteRoot: root });
  const list = buildItemListSchema({ id: listId, name, items, numberOfItems, itemType: "Place" });
  const breadcrumb = breadcrumbItems?.length
    ? buildBreadcrumbSchema({ id: breadcrumbId || canonical + "#breadcrumb", items: breadcrumbItems })
    : undefined;
  return { "@context": SCHEMA_CONTEXT, "@graph": [websiteNode, page, list, ...(breadcrumb ? [breadcrumb] : [])] };
}

/**
 * Build the place and breadcrumb nodes used by prerendered geographic pages.
 * Existing page-level WebPage fields remain the caller's responsibility and
 * can be retained with mergeStructuredData().
 */
export function buildPlaceSchema({
  canonicalUrl, place, siteRoot, directoryPath, directoryLabel,
  parentPlace, parentCountry,
}) {
  const canonical = absoluteUrl(canonicalUrl, siteRoot);
  if (!canonical || !place?.displayName
    || !Number.isFinite(place.latitude) || place.latitude < -90 || place.latitude > 90
    || !Number.isFinite(place.longitude) || place.longitude < -180 || place.longitude > 180) {
    throw new TypeError("Place requires canonicalUrl, displayName and valid geographic coordinates");
  }
  const rootUrl = absoluteUrl(siteRoot || canonical, canonical);
  const isCommune = place.kind === "commune";
  const isWilaya = place.kind === "wilaya";
  const resolvedParentPlace = parentPlace || (isCommune && place.region && place.wilayaSlug ? {
    name: place.region,
    canonicalUrl: rootUrl + "wilayas/" + place.wilayaSlug + "/",
  } : undefined);
  const countryCode = parentCountry?.code || place.countryCode || "";
  const countryName = parentCountry?.name || place.country || "";
  const countryId = rootUrl + "#country-" + (countryCode || countryName).toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const countryNode = countryName ? {
    "@type": "Country",
    "@id": countryId,
    name: countryName,
    identifier: clean(countryCode),
  } : undefined;
  const parentUrl = resolvedParentPlace?.canonicalUrl ? absoluteUrl(resolvedParentPlace.canonicalUrl, rootUrl) : undefined;
  const parentId = parentUrl ? parentUrl + "#place" : undefined;
  const parentNode = resolvedParentPlace && parentId ? {
    "@type": "AdministrativeArea",
    "@id": parentId,
    name: resolvedParentPlace.name,
    containedInPlace: countryNode ? { "@id": countryId } : undefined,
    address: countryNode ? {
      "@type": "PostalAddress",
      addressCountry: clean(countryCode),
      addressLocality: resolvedParentPlace.name,
    } : undefined,
    geo: Number.isFinite(resolvedParentPlace.latitude) && Number.isFinite(resolvedParentPlace.longitude)
      ? { "@type": "GeoCoordinates", latitude: resolvedParentPlace.latitude, longitude: resolvedParentPlace.longitude }
      : undefined,
  } : undefined;
  const breadcrumbItems = [
    { name: "الرئيسية", url: rootUrl },
    { name: directoryLabel || "الدليل", url: absoluteUrl(directoryPath || "", rootUrl) || rootUrl },
  ];
  if (isCommune && resolvedParentPlace) {
    breadcrumbItems.push({ name: "ولاية " + resolvedParentPlace.name, url: parentUrl });
  }
  breadcrumbItems.push({ name: place.displayName, url: canonical });
  const placeId = canonical + "#place";
  const breadcrumbId = canonical + "#breadcrumb";
  const placeNode = {
    "@type": isWilaya ? ["Place", "AdministrativeArea"] : "Place",
    "@id": placeId,
    name: place.displayName,
    alternateName: clean(place.englishName),
    address: {
      "@type": "PostalAddress",
      addressCountry: clean(countryCode),
      addressLocality: place.displayName,
      addressRegion: isCommune ? clean(place.region) : undefined,
    },
    geo: { "@type": "GeoCoordinates", latitude: place.latitude, longitude: place.longitude },
    containedInPlace: parentId ? { "@id": parentId } : countryNode ? { "@id": countryId } : undefined,
  };
  return {
    "@context": SCHEMA_CONTEXT,
    "@graph": [
      ...(countryNode ? [countryNode] : []),
      ...(parentNode ? [parentNode] : []),
      placeNode,
      buildBreadcrumbSchema({ id: breadcrumbId, items: breadcrumbItems }),
    ],
  };
}

/**
 * Merge additions without replacing any existing node sharing its @id.
 * Existing graph nodes are preserved byte-for-byte at the object level.
 */
export function mergeStructuredData(existing, additions) {
  const existingNodes = existing?.["@graph"] || (existing && existing["@type"] ? [existing] : []);
  const addedNodes = additions?.["@graph"] || (additions && additions["@type"] ? [additions] : []);
  const merged = [...existingNodes];
  const knownIds = new Set(existingNodes.map((node) => node?.["@id"]).filter(Boolean));
  for (const node of addedNodes) {
    if (!node || typeof node !== "object") throw new TypeError("Structured data nodes must be objects");
    if (node["@id"] && knownIds.has(node["@id"])) continue;
    merged.push(node);
    if (node["@id"]) knownIds.add(node["@id"]);
  }
  return { "@context": SCHEMA_CONTEXT, "@graph": merged };
}

export function serializeJsonLd(schema) {
  if (!schema || typeof schema !== "object") throw new TypeError("A JSON-LD object is required");
  return JSON.stringify(schema).replace(/</g, "\\u003c");
}

/**
 * Describe the canonical commune pages contained by one Algerian wilaya.
 * The returned references deliberately reuse each commune page's existing
 * #webpage and #place identifiers; this function never generates route slugs.
 */
export function buildWilayaContentsSchema({ wilaya, communes, siteRoot }) {
  if (!wilaya || wilaya.kind !== "wilaya" || !wilaya.slug || !wilaya.canonicalPath
    || !wilaya.displayName || !Array.isArray(communes) || !siteRoot) {
    throw new TypeError("A canonical wilaya, its commune records and siteRoot are required");
  }
  const canonical = absoluteUrl(siteRoot + wilaya.canonicalPath.replace(/^\\/+|\\/+$/g, "") + "/", siteRoot);
  const children = communes.filter((commune) =>
    commune?.kind === "commune" && commune.wilayaSlug === wilaya.slug
  );
  const items = children.map((commune) => {
    if (!commune.displayName || !commune.canonicalPath || !commune.slug) {
      throw new TypeError("Each child commune requires a display name and canonical path");
    }
    const url = absoluteUrl(siteRoot + commune.canonicalPath.replace(/^\\/+|\\/+$/g, "") + "/", siteRoot);
    return { name: commune.displayName, url };
  });
  const itemList = buildItemListSchema({
    id: canonical + "#communes",
    name: "بلديات ولاية " + wilaya.displayName,
    items,
    itemType: "WebPage",
    numberOfItems: items.length,
  });
  return {
    itemList,
    hasPart: items.map((item) => ({ "@id": item.url + "#webpage" })),
    containsPlace: items.map((item) => ({ "@id": item.url + "#place" })),
  };
}
