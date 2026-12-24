import assert from "node:assert/strict";
import { buildPlaceCatalog } from "./place-catalog.mjs";
import { buildCommuneCatalog } from "./commune-catalog.mjs";
import { buildPlaceContent } from "./place-content.mjs";
import { sitemapUrls, INDEXABLE_LANDING_ROUTES } from "./sitemap-core.mjs";

const siteUrl = process.env.SITE_URL || "https://imadtbn.github.io/meteo-dz/";
const site = new URL(siteUrl);
assert.equal(site.protocol, "https:", "Deployed site must use HTTPS");
const base = site.href.endsWith("/") ? site.href : site.href + "/";
const places = buildPlaceCatalog();
const communes = buildCommuneCatalog();
const expectedUrls = sitemapUrls(base, places);
const expectedRoot = base;

async function fetchPage(url, { cacheBust = false, cacheKey = "" } = {}) {
  let lastError;
  const requestUrl = new URL(url);
  if (cacheBust) requestUrl.searchParams.set("__meteo_verify", cacheKey || String(Date.now()));
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(requestUrl.href, {
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
        headers: {
          "user-agent": "meteo-dz-deployment-verifier/2.1",
          "cache-control": "no-cache, no-store, max-age=0",
          pragma: "no-cache",
        },
      });
      if ((response.status === 429 || response.status >= 500) && attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
        continue;
      }
      assert.equal(response.status, 200, requestUrl.href + " returned HTTP " + response.status);
      assert.equal(response.url, requestUrl.href, "Unexpected response URL: " + requestUrl.href);
      return response;
    } catch (error) {
      lastError = error;
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
        continue;
      }
    }
  }
  throw lastError || new Error("Unable to fetch " + requestUrl.href);
}

async function mapLimit(items, limit, task) {
  const results = new Array(items.length);
  let nextIndex = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = nextIndex++;
      if (index >= items.length) return;
      results[index] = await task(items[index], index);
    }
  }));
  return results;
}

const sitemapUrl = new URL("sitemap.xml", base).href;
const sitemapResponse = await fetchPage(sitemapUrl);
const sitemapXml = await sitemapResponse.text();
assert.match(sitemapXml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
assert.match(sitemapXml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);

const urls = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
assert.equal(urls.length, 1906, "Unexpected number of canonical sitemap URLs");
assert.equal(new Set(urls).size, urls.length, "Deployed sitemap contains duplicate URLs");
assert.deepEqual(urls, expectedUrls, "Deployed sitemap differs from the canonical geographic catalog");
assert.ok(urls.every((url) => url.startsWith(base) && !/[?#]/.test(url)), "Sitemap contains a noncanonical URL");
assert.ok(urls.includes(base), "Homepage is missing from sitemap");

const byKind = {
  wilaya: places.filter((place) => place.kind === "wilaya"),
  commune: places.filter((place) => place.kind === "commune"),
  arabCapital: places.filter((place) => place.kind === "arab-capital"),
  worldCapital: places.filter((place) => place.kind === "world-capital"),
};
assert.equal(byKind.wilaya.length, 69, "Expected 69 wilaya pages");
assert.equal(byKind.commune.length, 1609, "Expected 1,609 unique commune pages");
assert.equal(byKind.arabCapital.length, 22, "Expected 22 Arabic capital pages");
assert.equal(byKind.worldCapital.length, 195, "Expected 195 world capital pages");
const sourceCommuneCount = communes.reduce((sum, commune) => sum + commune.locations.length, 0);
assert.equal(sourceCommuneCount, 1708, "Every source commune record must be represented in the canonical catalog");
assert.equal(byKind.commune.reduce((sum, commune) => sum + commune.locations.length, 0), 1708);

const geographicUrls = urls.filter((url) => /\/(wilayas|communes|arab-capitals|world-capitals)\/[^/]+\/$/.test(new URL(url).pathname));
const communeUrls = geographicUrls.filter((url) => new URL(url).pathname.includes("/communes/"));
assert.equal(geographicUrls.length, places.length, "Every geographic page must have one sitemap URL");
assert.equal(communeUrls.length, 1609, "Every canonical commune page must have one sitemap URL");
assert.ok(communeUrls.every((url) => !/\d/.test(new URL(url).pathname.split("/").filter(Boolean).at(-1))), "Canonical commune URLs must not contain IDs or postal-code digits");

const requiredRoutes = [
  ...INDEXABLE_LANDING_ROUTES,
];
for (const route of requiredRoutes) {
  assert.ok(urls.includes(new URL(route + "/", base).href), "Required directory missing from sitemap: " + route);
}

const robotsUrl = new URL("robots.txt", base).href;
const robotsResponse = await fetchPage(robotsUrl);
const robots = await robotsResponse.text();
assert.match(robots, /^User-agent:\s*\*/m);
assert.ok(robots.includes("Sitemap: " + sitemapUrl), "robots.txt does not reference the deployed sitemap");

const sitemapHtmlUrl = new URL("sitemap.html", base).href;
const sitemapHtmlResponse = await fetchPage(sitemapHtmlUrl);
const sitemapHtml = await sitemapHtmlResponse.text();
assert.match(sitemapHtml, /<title>خريطة الموقع/);
const htmlLinks = [...sitemapHtml.matchAll(/href="([^"]+)"/g)].map((match) => new URL(match[1], base).href);
const htmlGeographicLinks = htmlLinks.filter((url) => /\/(wilayas|communes|arab-capitals|world-capitals)\/[^/]+\/$/.test(new URL(url).pathname));
assert.equal(htmlGeographicLinks.length, places.length, "HTML sitemap must link every geographic page exactly once");
assert.equal(new Set(htmlGeographicLinks).size, places.length, "HTML sitemap contains duplicate geographic links");
assert.deepEqual(
  [...htmlGeographicLinks].sort(),
  geographicUrls.slice().sort(),
  "HTML and XML sitemaps must contain the same geographic page URLs",
);

const placeByUrl = new Map(places.map((place) => [expectedRoot + place.canonicalPath + "/", place]));
const legacyRedirects = new Map([
  [base + "communes/tinerkouk-timimoun-49016/", base + "communes/tinerkouk-timimoun/"],
  [base + "communes/deldoul-timimoun-49017/", base + "communes/deldoul-timimoun/"],
  [base + "communes/ouled-aissa-timimoun-49027/", base + "communes/ouled-aissa-timimoun/"],
  [base + "communes/timiaouine-bordj-badji-mokhtar-50028/", base + "communes/timiaouine-bordj-badji-mokhtar/"],
  [base + "communes/inoughissen-127/", base + "communes/inoughissen-batna/"],
  [base + "communes/el-adjiba-327/", base + "communes/el-adjiba-bouira/"],
  ...byKind.wilaya.map((wilaya) => [
    base + "weather/" + wilaya.slug + "/",
    base + "wilayas/" + wilaya.slug + "/",
  ]),
]);
assert.equal(
  [...legacyRedirects.keys()].filter((url) => url.includes("/weather/")).length,
  byKind.wilaya.length,
  "Every legacy wilaya route must have a redirect verification entry",
);

await mapLimit(urls, 12, async (url) => {
  let response;
  let html;
  if (url === base) {
    const retryDelays = [0, 2000, 5000, 10000];
    const diagnostics = [];
    let gtmValid = false;
    for (let attempt = 0; attempt < retryDelays.length; attempt += 1) {
      if (retryDelays[attempt] > 0) {
        await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
      }
      response = await fetchPage(url, {
        cacheBust: true,
        cacheKey: [
          process.env.GITHUB_RUN_ID || "local",
          process.env.GITHUB_RUN_ATTEMPT || "1",
          attempt,
        ].join("-"),
      });
      html = await response.text();
      const checks = {
        newContainer: html.includes("GTM-WGLLH4S2"),
        noLegacyContainer: !html.includes("GTM-M58X5KJ8") && !html.includes("GTM-K3DQR9RT"),
        bootstrap: html.includes("new Date()") && html.includes("gtm.js?id=GTM-WGLLH4S2"),
        noscript: html.includes("googletagmanager.com/ns.html?id=GTM-WGLLH4S2"),
      };
      diagnostics.push({
        attempt: attempt + 1,
        status: response.status,
        bytes: Buffer.byteLength(html, "utf8"),
        checks,
        cache: {
          age: response.headers.get("age"),
          cacheControl: response.headers.get("cache-control"),
          cdnCache: response.headers.get("x-cache") || response.headers.get("cf-cache-status"),
          etag: response.headers.get("etag"),
          lastModified: response.headers.get("last-modified"),
          via: response.headers.get("via"),
        },
      });
      gtmValid = Object.values(checks).every(Boolean);
      if (gtmValid) break;
    }
    if (!gtmValid) {
      console.error(
        "[verify-live] Homepage GTM diagnostics:",
        JSON.stringify({
          url,
          attempts: diagnostics,
          bodyStart: html.slice(0, 700),
          bodyEnd: html.slice(-300),
        }),
      );
    }
    assert.ok(gtmValid, "Live homepage GTM verification failed after cache-bypassed retries; inspect [verify-live] diagnostics");
  } else {
    response = await fetchPage(url);
    html = await response.text();
  }
  const gtmLoaderCount = html.split("https://www.googletagmanager.com/gtm.js").length - 1;
  const gtmNoscriptCount = html.split("https://www.googletagmanager.com/ns.html").length - 1;
  assert.equal(gtmLoaderCount, 1, "Every canonical page must load GTM exactly once: " + url);
  assert.equal(gtmNoscriptCount, 1, "Every canonical page must include one GTM noscript block: " + url);
  assert.ok(html.includes("GTM-WGLLH4S2"), "Active GTM container missing: " + url);
  assert.ok(!html.includes("GTM-M58X5KJ8") && !html.includes("GTM-K3DQR9RT"), "Legacy GTM container found: " + url);
  assert.match(html, /<title>[^<]+<\/title>/, "Missing title: " + url);
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"\s*\/?\s*>/i);
  assert.ok(canonical, "Missing canonical: " + url);
  assert.equal(canonical[1], url, "Canonical mismatch: " + url);

  // Canonical pages must never link users or crawlers back to legacy wilaya routes.
  for (const wilaya of byKind.wilaya) {
    assert.ok(
      !html.includes('href="' + base + "weather/" + wilaya.slug + '/"')
        && !html.includes('href="/weather/' + wilaya.slug + '/"'),
      "Canonical page contains an internal link to a legacy wilaya URL: " + url + " -> " + wilaya.slug,
    );
  }

  if (url === base + "arab-capitals/") {
    for (const capital of byKind.arabCapital) {
      assert.ok(html.includes('href="' + base + capital.canonicalPath + '/"'), "Arabic capitals page is missing a crawlable capital link: " + capital.slug);
    }
  }
  if (url === base + "world-search/") {
    for (const route of ["world-capitals/", "arab-capitals/", "wilayas/", "communes/"]) {
      assert.ok(html.includes('href="' + base + route + '"'), "World search is missing a crawlable directory link: " + route);
    }
  }

  const place = placeByUrl.get(url);
  if (!place) return;
  assert.ok(html.includes(place.displayName), "Missing place-specific HTML content: " + place.canonicalPath);
  assert.equal((html.match(/<h1\b/gi) || []).length, 1, "Deployed geographic page must contain exactly one H1: " + url);
  const placeContent = buildPlaceContent(place, places);
  for (const paragraph of placeContent.paragraphs) {
    assert.ok(html.includes(paragraph), "Deployed page is missing factual place copy: " + url);
  }
  for (const fact of placeContent.facts) {
    const value = fact.includes(": ") ? fact.slice(fact.indexOf(": ") + 2) : fact;
    assert.ok(html.includes(value), "Deployed page is missing source-backed fact " + fact + ": " + url);
  }
  if (place.kind === "commune") {
    assert.ok(html.includes('href="' + expectedRoot + placeContent.parent.canonicalPath + '/"'), "Deployed commune page is missing its parent wilaya link: " + url);
    for (const nearby of placeContent.nearby) {
      assert.ok(html.includes('href="' + expectedRoot + nearby.canonicalPath + '/"'), "Deployed commune page is missing nearby commune link: " + nearby.slug);
    }
    assert.ok(html.includes("المسافة بين الإحداثيات المرجعية"), "Deployed nearby links must disclose approximate coordinate distances: " + url);
  }

  assert.match(html, /<script type="application\/ld\+json">[\s\S]*?<\/script>/, "Place JSON-LD missing: " + url);
  const jsonLdMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  const jsonLd = JSON.parse(jsonLdMatch[1]);
  assert.equal(jsonLd["@context"], "https://schema.org", "Unexpected JSON-LD context: " + url);
  const graph = jsonLd["@graph"] || [];
  const webPageNode = graph.find((node) => node["@type"] === "WebPage");
  const placeNode = graph.find((node) => node["@id"] === url + "#place");
  const websiteNode = graph.find((node) => node["@type"] === "WebSite");
  const countryNode = graph.find((node) => node["@type"] === "Country");
  const breadcrumbNode = graph.find((node) => node["@type"] === "BreadcrumbList");
  assert.equal(webPageNode?.url, url, "WebPage structured URL mismatch: " + url);
  assert.equal(webPageNode?.["@id"], url + "#webpage", "WebPage @id mismatch: " + url);
  assert.equal(webPageNode?.isPartOf?.["@id"], expectedRoot + "#website", "WebPage must reference the canonical WebSite: " + url);
  assert.equal(websiteNode?.["@id"], expectedRoot + "#website", "Canonical WebSite entity missing: " + url);
  assert.equal(webPageNode?.about?.["@id"], placeNode?.["@id"], "WebPage about must reference its Place entity: " + url);
  assert.equal(webPageNode?.mainEntity?.["@id"], placeNode?.["@id"], "WebPage mainEntity must reference its Place entity: " + url);
  assert.ok(placeNode, "Place entity missing: " + url);
  const placeTypes = Array.isArray(placeNode["@type"]) ? placeNode["@type"] : [placeNode["@type"]];
  assert.ok(placeTypes.includes("Place"), "Place type missing: " + url);
  assert.equal(placeNode.geo?.latitude, place.latitude, "Latitude mismatch: " + url);
  assert.equal(placeNode.geo?.longitude, place.longitude, "Longitude mismatch: " + url);
  assert.ok(countryNode && countryNode.name === place.country, "Country entity missing or incorrect: " + url);
  assert.ok(typeof placeNode.containedInPlace?.["@id"] === "string", "Place geographic parent reference missing: " + url);
  assert.equal(breadcrumbNode?.["@id"], url + "#breadcrumb", "Breadcrumb @id mismatch: " + url);
  assert.equal(breadcrumbNode?.itemListElement?.length, place.kind === "commune" ? 4 : 3, "Breadcrumb depth mismatch: " + url);

  if (place.kind === "wilaya") {
    assert.ok(placeTypes.includes("AdministrativeArea"), "Wilaya must be an AdministrativeArea: " + place.slug);
    assert.equal(placeNode.containedInPlace?.["@id"], countryNode["@id"], "Wilaya must reference Algeria: " + place.slug);
    const childCommunes = places.filter((commune) => commune.kind === "commune" && commune.wilayaSlug === place.slug);
    const communeList = graph.find((node) => node["@id"] === url + "#communes");
    assert.ok(communeList && communeList["@type"] === "ItemList", "Wilaya commune ItemList missing: " + place.slug);
    assert.equal(communeList.numberOfItems, childCommunes.length, "Wilaya commune ItemList count mismatch: " + place.slug);
    const expectedCommunePageIds = childCommunes.map((commune) => base + commune.canonicalPath + "/#webpage");
    const expectedCommunePlaceIds = childCommunes.map((commune) => base + commune.canonicalPath + "/#place");
    assert.deepEqual(communeList.itemListElement.map((item) => item.item["@id"]), expectedCommunePageIds, "Wilaya ItemList must reference every canonical commune page: " + place.slug);
    assert.deepEqual(webPageNode?.hasPart?.map((item) => item["@id"]), expectedCommunePageIds, "Wilaya hasPart must reference every child commune page: " + place.slug);
    assert.deepEqual(placeNode.containsPlace?.map((item) => item["@id"]), expectedCommunePlaceIds, "Wilaya must contain every child commune Place entity: " + place.slug);
    assert.ok(html.includes('<h2 id="wilaya-communes">بلديات ولاية ' + place.displayName + "</h2>"), "Wilaya page is missing its visible commune section: " + place.slug);
    for (const commune of childCommunes) {
      assert.ok(html.includes('href="' + base + commune.canonicalPath + '/">' + commune.displayName + "</a>"), "Wilaya page is missing a crawlable commune link: " + commune.slug);
    }
  }
  if (place.kind === "arab-capital" || place.kind === "world-capital") {
    assert.equal(placeNode.containedInPlace?.["@id"], countryNode["@id"], "Capital must reference its country: " + place.slug);
  }

  if (place.kind === "commune") {
    const expectedWilayaId = expectedRoot + "wilayas/" + place.wilayaSlug + "/#place";
    const parentWilaya = graph.find((node) => node["@id"] === expectedWilayaId);
    assert.ok(parentWilaya, "Commune graph must include its parent wilaya entity: " + place.slug);
    assert.equal(parentWilaya["@type"], "AdministrativeArea", "Commune parent must be an AdministrativeArea: " + place.slug);
    assert.equal(placeNode.containedInPlace?.["@id"], expectedWilayaId, "Commune must reference its parent wilaya: " + place.slug);
    assert.equal(parentWilaya.containedInPlace?.["@id"], countryNode["@id"], "Parent wilaya must reference Algeria: " + place.slug);
    assert.ok(place.wilayaSlug && place.wilayaId, "Commune is missing its parent wilaya: " + place.slug);
    assert.ok(html.includes("/wilayas/" + place.wilayaSlug + "/"), "Commune page is not linked to its parent wilaya: " + place.slug);
    assert.ok(html.includes("دليل البلديات"), "Commune page is missing its national directory link: " + place.slug);
    assert.ok(place.latitude >= 18 && place.latitude <= 38 && place.longitude >= -9 && place.longitude <= 12, "Commune coordinates are outside Algeria: " + place.slug);
    if (place.slug === "tamtert-beni-abbes" || place.slug === "tamtert-bechar") {
      assert.equal(place.locations.length, 1, "Same-named Tamtert communes must retain separate wilaya-specific records");
      const location = place.locations[0];
      assert.ok(html.includes('data-source-id="' + location.id + '"'), "Tamtert live page is missing its source location: " + place.slug);
      assert.ok(html.includes("lat=" + location.latitude + "&amp;lon=" + location.longitude), "Tamtert live page is missing its separate weather link: " + place.slug);
    }
  }
});

for (const [legacyUrl, targetUrl] of legacyRedirects) {
  const response = await fetchPage(legacyUrl);
  const html = await response.text();
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"\s*\/?\s*>/i);
  assert.equal(canonical?.[1], targetUrl, "Legacy URL canonical target mismatch: " + legacyUrl);
  assert.match(html, /http-equiv="refresh"/, "Legacy URL must contain a meta refresh: " + legacyUrl);
  assert.ok(html.includes("window.location.replace"), "Legacy URL must contain a client redirect: " + legacyUrl);
  assert.match(html, /name="robots" content="index,follow"/, "Legacy URL must allow indexing: " + legacyUrl);
  assert.doesNotMatch(html, /name="robots" content="noindex/i, "Legacy URL must not carry noindex: " + legacyUrl);
  assert.ok(!urls.includes(legacyUrl), "Legacy URL must not appear in sitemap: " + legacyUrl);
  assert.ok(urls.includes(targetUrl), "Legacy URL destination must be present in sitemap: " + targetUrl);
}

for (const route of ["favorites/", "global-weather/"]) {
  const utilityUrl = new URL(route, base).href;
  const response = await fetchPage(utilityUrl);
  const html = await response.text();
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"\s*\/?\s*>/i);
  assert.equal(canonical?.[1], utilityUrl, "Utility page canonical mismatch: " + utilityUrl);
  assert.match(html, /name="robots" content="index,follow(?:,[^"]*)?"/, "Utility page must allow indexing: " + utilityUrl);
  assert.doesNotMatch(html, /name="robots" content="noindex/i, "Utility page must not carry noindex: " + utilityUrl);
  assert.ok(!urls.includes(utilityUrl), "Noindex utility page must not appear in sitemap: " + utilityUrl);
}

const beniImageUrl = new URL("images/beni-abbes.jpg", base).href;
const beniImageResponse = await fetchPage(beniImageUrl);
assert.match(beniImageResponse.headers.get("content-type") || "", /^image\/jpeg/i, "Beni Abbes image must remain a JPEG asset");
assert.ok(!urls.includes(beniImageUrl), "Image assets must not appear in the XML sitemap");

console.log(
  "Full deployment verification passed: " + urls.length + " sitemap URLs, " +
  byKind.wilaya.length + " wilayas, " + sourceCommuneCount + " source commune records grouped into " +
  byKind.commune.length + " canonical commune pages, " + byKind.arabCapital.length +
  " Arabic capitals, " + byKind.worldCapital.length + " world capitals, and " +
  htmlGeographicLinks.length + " matching HTML sitemap links. All sitemap pages returned HTTP 200 with valid canonical metadata."
);
