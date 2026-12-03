/** Prerender indexable landing pages for every unique geographic place. */
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildPlaceCatalog } from "./place-catalog.mjs";
import { buildPlaceContent } from "./place-content.mjs";
import { buildSitemap, buildSitemapHtml, sitemapUrls } from "./sitemap-core.mjs";
import { buildWebsiteSchema, buildWebPageSchema, buildPlaceSchema, buildWilayaContentsSchema, serializeJsonLd } from "./structured-data.mjs";
import { buildDirectoryCollections, buildHomepageData, renderDirectoryLinks, renderHomepageDirectoryLinks } from "./directory-pages.mjs";

const dist = path.resolve("dist/public");
await rm(path.join(dist, "__manus__"), { recursive: true, force: true });
const template = await readFile(path.join(dist, "index.html"), "utf8");
const gtmHeadStart = template.indexOf("<!-- Google Tag Manager:");
const gtmNoScriptStart = template.indexOf("<!-- Google Tag Manager (noscript) -->");
const gtmNoScriptEnd = template.indexOf("<!-- End Google Tag Manager (noscript) -->") + "<!-- End Google Tag Manager (noscript) -->".length;
let gtmHeadEnd = gtmHeadStart;
for (let script = 0; script < 2; script += 1) {
  gtmHeadEnd = template.indexOf("</script>", gtmHeadEnd);
  if (gtmHeadEnd < 0) throw new Error("The canonical GTM bootstrap script is incomplete.");
  gtmHeadEnd += "</script>".length;
}
const gtmHead = gtmHeadStart >= 0 ? template.slice(gtmHeadStart, gtmHeadEnd) : "";
const gtmNoScript = gtmNoScriptStart >= 0 && gtmNoScriptEnd > gtmNoScriptStart ? template.slice(gtmNoScriptStart, gtmNoScriptEnd) : "";
if (!gtmHead.includes("GTM-WGLLH4S2") || !gtmHead.includes("gtag('js', new Date())") || !gtmNoScript.includes("GTM-WGLLH4S2")) {
  throw new Error("The canonical GTM installation is missing or invalid in the HTML template.");
}
const siteUrl = process.env.SITE_URL || (process.env.DEPLOY_TARGET === "github" ? "https://imadtbn.github.io/meteo-dz" : "https://meteo-dz-modernized.manus.space");
const siteRoot = `${siteUrl.replace(/\/$/, "")}/`;
const places = buildPlaceCatalog();
const directoryCollections = buildDirectoryCollections(places, siteRoot);
const directoryBySlug = new Map(directoryCollections.map((collection) => [collection.slug, collection]));
const escapeHtml = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const escapeXml = (value) => escapeHtml(value);
const writtenRedirects = new Set();
async function writeLegacyRedirect(relativePath, canonical, displayName) {
  if (!relativePath || relativePath === canonical.replace(siteRoot, "").replace(/\/$/, "")) return;
  if (writtenRedirects.has(relativePath)) throw new Error("Duplicate legacy redirect path: " + relativePath);
  writtenRedirects.add(relativePath);
  const output = path.join(dist, relativePath);
  const redirectPage = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>تم تحديث رابط ' + escapeHtml(displayName) + '</title><link rel="canonical" href="' + escapeHtml(canonical) + '"><meta name="robots" content="noindex,follow"><meta http-equiv="refresh" content="0;url=' + escapeHtml(canonical) + '"><script>window.location.replace(' + JSON.stringify(canonical) + ');</script></head><body><main><h1>تم تحديث الرابط</h1><p>الرابط الجديد لـ ' + escapeHtml(displayName) + ':</p><p><a href="' + escapeHtml(canonical) + '">' + escapeHtml(canonical) + '</a></p></main></body></html>';
  await mkdir(output, { recursive: true });
  const trackedRedirectPage = redirectPage.replace("</head>", gtmHead + "</head>").replace("<body>", "<body>" + gtmNoScript);
  await writeFile(path.join(output, "index.html"), trackedRedirectPage);
}


function setSeo(html, { title, description, canonical, image = siteRoot + "social-preview.png" }) {
  const replaceMeta = (source, attr, key, value) => {
    const pattern = new RegExp('<meta ' + attr + '="' + key + '" content="[^"]*"\\s*/>');
    if (!pattern.test(source)) throw new Error("SEO tag missing: " + key);
    return source.replace(pattern, '<meta ' + attr + '="' + key + '" content="' + escapeXml(value) + '" />');
  };
  let result = html.replace(/<title>[^<]*<\/title>/, '<title>' + escapeXml(title) + '</title>');
  result = result.replace(/<link rel="canonical" href="[^"]*" \/>/, '<link rel="canonical" href="' + escapeXml(canonical) + '" />');
  for (const [attr, key, value] of [
    ["name", "description", description],
    ["property", "og:title", title],
    ["property", "og:description", description],
    ["property", "og:url", canonical],
    ["property", "og:image", image],
    ["name", "twitter:title", title],
    ["name", "twitter:description", description],
    ["name", "twitter:image", image],
  ]) result = replaceMeta(result, attr, key, value);
  return result;
}

const homepageSchema = buildHomepageData(siteRoot, directoryCollections);
const homepageLinks = renderHomepageDirectoryLinks(directoryCollections);
const homepageDescription = "تابع الطقس في الجزائر والولايات والبلديات، واستكشف 22 عاصمة عربية و195 عاصمة عالمية عبر صفحات مستقلة تعرض درجات الحرارة والتوقعات والرياح والأمطار.";
const homepageFallback = '<main dir="rtl" lang="ar"><section class="hero-band"><div class="hero-content"><span class="eyebrow">مرصد الأطلس · الطقس الجزائري والعالمي</span><h1>الطقس في الجزائر وعواصم العالم</h1><p>' + escapeHtml(homepageDescription) + '</p><p>اختر موقعك الجغرافي أو ابحث عن مدينة لمراجعة القراءة الحالية والتوقعات المحلية.</p></div></section><section class="dashboard-shell"><div class="section-intro"><span>أدلة الطقس والجغرافيا</span><h2>استكشف الولايات والبلديات والعواصم</h2><p>تضم الأدلة صفحات مستقلة مرتبطة بالموقع الجغرافي، وتساعدك على الانتقال من دليل البلد أو المنطقة إلى صفحة المدينة أو الولاية المقصودة.</p></div>' + homepageLinks + '</section></main>';
const homepageHtml = setSeo(template, {
  title: "الطقس الجزائري والعالمي — مرصد الأطلس",
  description: homepageDescription,
  canonical: siteRoot,
}).replace("<body>", '<body><script type="application/ld+json">' + serializeJsonLd(homepageSchema) + "</script>").replace('<div id="root"></div>', '<div id="root">' + homepageFallback + "</div>");
await writeFile(path.join(dist, "index.html"), homepageHtml);

// The repository keeps original city photography outside Vite's client/public directory.
await cp(path.resolve("images"), path.join(dist, "images"), { recursive: true, force: true });
await mkdir(path.join(dist, "data"), { recursive: true });
await cp(path.resolve("data/global-search-index.json"), path.join(dist, "data/global-search-index.json"), { force: true });
await cp(path.resolve("client/public/data/communes.json"), path.join(dist, "data/communes.json"), { force: true });

for (const place of places) {
  const canonical = siteRoot + place.canonicalPath + "/";
  const title = place.kind === "commune"
    ? "طقس بلدية " + place.displayName + " اليوم في ولاية " + place.region + " | مرصد الأطلس"
    : "طقس " + place.displayName + " اليوم | " + place.country + " | مرصد الأطلس";
  const description = place.kind === "commune"
    ? "تعرف على حالة الطقس في بلدية " + place.displayName + " بولاية " + place.region + "، درجات الحرارة الحالية وتوقعات الأيام القادمة والرياح والأمطار وفق إحداثيات البلدية. Weather in " + place.englishName + "."
    : "حالة الطقس في " + place.displayName + "، " + place.country + "، مع توقعات الأيام القادمة وبيانات الموقع الجغرافي. " + (place.englishName ? "Weather in " + place.englishName + "." : "");
  const image = place.image ? siteRoot + place.image : siteRoot + "social-preview.png";
  const placeContent = buildPlaceContent(place, places);
  const relatedCandidates = places.filter((candidate) => {
    if (candidate.slug === place.slug) return false;
    if (place.kind === "commune") return candidate.kind === "commune" && candidate.wilayaId === place.wilayaId;
    if (place.kind === "wilaya") return candidate.kind === "wilaya" && Boolean(place.region) && candidate.region === place.region;
    if (place.kind === "world-capital") return candidate.kind === "world-capital" && Boolean(place.continent) && candidate.continent === place.continent;
    return candidate.kind === "arab-capital";
  });
  const relatedPlaces = place.kind === "commune" ? placeContent.nearby : (relatedCandidates.length ? relatedCandidates : places.filter((candidate) => candidate.slug !== place.slug && candidate.kind === place.kind)).slice(0, 6);
  const directoryPath = place.kind === "commune" ? "communes/" : place.kind === "wilaya" ? "wilayas/" : place.kind === "arab-capital" ? "arab-capitals/" : "world-capitals/";
  const directoryLabel = place.kind === "commune" ? "دليل البلديات" : place.kind === "wilaya" ? "دليل الولايات" : place.kind === "arab-capital" ? "العواصم العربية" : "عواصم العالم";
  const parentWilaya = place.kind === "commune"
    ? places.find((candidate) => candidate.kind === "wilaya" && candidate.slug === place.wilayaSlug)
    : undefined;
  if (place.kind === "commune" && !parentWilaya) {
    throw new Error("Missing canonical wilaya parent for commune: " + place.canonicalPath);
  }
  const parentCountry = {
    name: place.kind === "wilaya" || place.kind === "commune" ? "الجزائر" : place.country,
    code: place.kind === "wilaya" || place.kind === "commune" ? "DZ" : place.countryCode,
  };
  const placeGraph = buildPlaceSchema({
    canonicalUrl: canonical,
    siteRoot,
    place,
    directoryPath,
    directoryLabel,
    parentCountry,
    parentPlace: parentWilaya ? {
      name: parentWilaya.displayName,
      canonicalUrl: siteRoot + parentWilaya.canonicalPath + "/",
      latitude: parentWilaya.latitude,
      longitude: parentWilaya.longitude,
    } : undefined,
  });
  const wilayaContents = place.kind === "wilaya"
    ? buildWilayaContentsSchema({ wilaya: place, communes: places, siteRoot })
    : undefined;
  if (wilayaContents) {
    const wilayaPlaceNode = placeGraph["@graph"].find((node) => node["@id"] === canonical + "#place");
    if (!wilayaPlaceNode) throw new Error("Missing wilaya Place node for " + place.canonicalPath);
    wilayaPlaceNode.containsPlace = wilayaContents.containsPlace;
  }
  const websiteNode = buildWebsiteSchema({ siteRoot });
  const pageNode = {
    ...buildWebPageSchema({
      url: canonical,
      name: title,
      description,
      websiteId: websiteNode["@id"],
      primaryImage: place.image ? image : undefined,
      mainEntityId: canonical + "#place",
      breadcrumbId: canonical + "#breadcrumb",
    }),
    keywords: [
      place.displayName,
      place.englishName,
      "الطقس في " + place.displayName,
      "حالة الطقس " + place.displayName,
      "weather " + place.englishName,
      "forecast " + place.englishName,
      place.kind === "commune" ? "بلدية " + place.displayName : "",
      place.kind === "wilaya" ? "ولاية " + place.displayName : "",
      place.country,
    ].filter(Boolean).join(", "),
    about: { "@id": canonical + "#place" },
    hasPart: wilayaContents?.hasPart,
  };
  const structuredData = serializeJsonLd({
    "@context": "https://schema.org",
    "@graph": [websiteNode, pageNode, ...placeGraph["@graph"], ...(wilayaContents ? [wilayaContents.itemList] : [])],
  });
  const photo = place.image ? `<img src="${escapeHtml(siteRoot + place.image)}" alt="صورة ${escapeHtml(place.displayName)}" width="960" height="540" loading="eager" fetchpriority="high">` : "";
  const liveUrl = siteRoot + "global-weather/?lat=" + place.latitude + "&lon=" + place.longitude + "&name=" + encodeURIComponent(place.displayName);
  const communeLocations = place.kind === "commune" ? place.locations.map((location, index) => {
    const locationName = location.displayName || place.displayName;
    const locationUrl = siteRoot + "global-weather/?lat=" + location.latitude + "&lon=" + location.longitude + "&name=" + encodeURIComponent(locationName);
    const postalText = location.postCode ? " · الرمز البريدي " + location.postCode : "";
    return '<li data-source-id="' + escapeHtml(location.id) + '"><h3>الموقع ' + (index + 1) + ': ' + escapeHtml(locationName) + '</h3><p>' + escapeHtml(location.englishName || "") + postalText + ' · الإحداثيات: ' + location.latitude + ', ' + location.longitude + '</p><a href="' + escapeHtml(locationUrl) + '">عرض الطقس والتوقعات لهذا الموقع</a></li>';
  }).join("") : "";
  const communeLocationsSection = communeLocations
    ? '<section aria-labelledby="commune-weather-sites"><h2 id="commune-weather-sites">مواقع الطقس داخل البلدية</h2><p>تحتفظ هذه الصفحة ببيانات كل موقع جغرافي بصورة مستقلة، ويمكن فتح نشرة الطقس لكل موقع على حدة.</p><ul>' + communeLocations + '</ul></section>'
    : "";
  const liveWeatherLink = place.kind === "commune" ? communeLocationsSection
    : '<p><a href="' + escapeHtml(liveUrl) + '">عرض النشرة الجوية والتوقعات المباشرة</a></p>';
  const relatedLinks = relatedPlaces.map((candidate) =>
    '<li><a class="related-place-link" href="' + siteRoot + candidate.canonicalPath + '/">' + escapeHtml(candidate.displayName) + '</a></li>',
  ).join("");
  const regionText = place.region ? " وتقع ضمن " + place.region : "";
  const parentLink = place.kind === "commune" ? ' · <a href="' + siteRoot + "wilayas/" + place.wilayaSlug + '/">ولاية ' + escapeHtml(place.region) + "</a>" : "";
  const relatedHeading = place.kind === "commune" ? "بلديات قريبة جغرافيًا في ولاية " + escapeHtml(place.region) : "مواقع ذات صلة";
  const relatedNav = place.kind === "commune"
    ? '<nav aria-label="' + relatedHeading + '"><strong>' + relatedHeading + '</strong><p>ترتيب تقريبي حسب المسافة بين الإحداثيات المرجعية، وليس مسافة طريق.</p><ul>' + relatedPlaces.map((candidate) => '<li><a class="related-place-link" href="' + siteRoot + candidate.canonicalPath + '/">' + escapeHtml(candidate.displayName) + '</a> · نحو ' + candidate.distanceKm.toFixed(1) + ' كم</li>').join("") + '</ul></nav>'
    : '<section aria-labelledby="related-places"><h2 id="related-places">' + relatedHeading + "</h2><ul>" + relatedLinks + "</ul></section>";
  const noscriptHeading = place.kind === "wilaya" || place.kind === "commune" ? "h2" : "h1";
  const noscript = '<noscript><main dir="rtl" lang="ar"><nav aria-label="مسار التنقل"><a href="' + siteRoot + '">الرئيسية</a> / <a href="' + siteRoot + directoryPath + '">' + directoryLabel + '</a>' + parentLink + ' / ' + escapeHtml(place.displayName) + '</nav><article><' + noscriptHeading + '>' + escapeHtml(title) + '</' + noscriptHeading + '>' + photo + '<p>' + escapeHtml(description) + ' تقع ' + escapeHtml(place.displayName) + ' في ' + escapeHtml(place.country) + escapeHtml(regionText) + '، وإحداثياتها المرجعية ' + place.latitude + ' شمالاً/جنوباً و' + place.longitude + ' شرقاً/غرباً.</p><p>تعرض الصفحة المواقع الجغرافية المسجلة وروابط مستقلة لقراءة الطقس والتوقعات وفق الإحداثيات المحفوظة في سجل المشروع.</p>' + liveWeatherLink + relatedNav + '<p><a href="' + siteRoot + 'world-search/">البحث العالمي عن مدينة أخرى</a> · <a href="' + siteRoot + 'weather-map/">استكشاف خريطة الطقس</a></p></article></main></noscript>';
  const factsHtml = placeContent.facts.length
    ? '<dl class="place-facts">' + placeContent.facts.map((fact) => {
      const separator = fact.indexOf(": ");
      return '<div><dt>' + escapeHtml(separator >= 0 ? fact.slice(0, separator) : "معلومة جغرافية") + '</dt><dd>' + escapeHtml(separator >= 0 ? fact.slice(separator + 2) : fact) + '</dd></div>';
    }).join("") + '</dl>'
    : "";
  const paragraphsHtml = placeContent.paragraphs.map((paragraph) => '<p>' + escapeHtml(paragraph) + '</p>').join("");
  const wilayaFallback = place.kind === "wilaya"
    ? '<main dir="rtl" lang="ar"><article><h1>طقس ولاية ' + escapeHtml(place.displayName) + ' اليوم</h1>' + paragraphsHtml + factsHtml + '<section aria-labelledby="wilaya-communes"><h2 id="wilaya-communes">بلديات ولاية ' +
      escapeHtml(place.displayName) + '</h2><ul>' +
      placeContent.communes.map((commune) => '<li><a href="' + escapeHtml(siteRoot + commune.canonicalPath + '/') + '">' +
        escapeHtml(commune.displayName) + '</a></li>').join("") +
      '</ul></section></article></main>'
    : "";
  const communeFallback = place.kind === "commune"
    ? '<main dir="rtl" lang="ar"><article><h1>طقس بلدية ' + escapeHtml(place.displayName) + ' اليوم</h1>' + paragraphsHtml + factsHtml +
      '<p><a href="' + escapeHtml(siteRoot + parentWilaya.canonicalPath + '/') + '">العودة إلى صفحة ولاية ' + escapeHtml(parentWilaya.displayName) + '</a></p>' +
      relatedNav + '</article></main>'
    : "";
  const placeFallback = wilayaFallback || communeFallback;
  const page = setSeo(template, { title, description, canonical, image })
    .replace("<body>", '<body>' + noscript + '<script type="application/ld+json">' + structuredData + "</script>")
    .replace('<div id="root"></div>', placeFallback ? '<div id="root">' + placeFallback + '</div>' : '<div id="root"></div>');
  const output = path.join(dist, place.canonicalPath);
  await mkdir(output, { recursive: true });
  await writeFile(path.join(output, "index.html"), page);

  // GitHub Pages cannot emit HTTP 301 rules. Keep old commune and wilaya paths as noindex HTML redirects.
  const legacyPaths = place.kind === "commune"
    ? (place.legacySlugs || []).map((slug) => "communes/" + slug)
    : place.kind === "wilaya" ? ["weather/" + place.slug] : [];
  for (const legacyPath of legacyPaths) {
    await writeLegacyRedirect(legacyPath, canonical, place.displayName);
  }
}

const landingPages = [
  ["weather", "دليل الطقس في الجزائر", "استعرض صفحات الطقس المستقلة لجميع الولايات الجزائرية."],
  ["wilayas", "ولايات الجزائر الـ69", "دليل جميع الولايات الجزائرية مع روابط طقس ثابتة."],
  ["communes", "دليل البلديات الجزائرية", "دليل بحث شامل لجميع البلديات الجزائرية مع صفحات طقس مستقلة لكل بلدية."],
  ["arab-capitals", "طقس عواصم الدول العربية", "دليل طقس عواصم الدول العربية وصفحات مستقلة لكل عاصمة."],
  ["world-capitals", "طقس عواصم العالم", "دليل الطقس في عواصم الدول حول العالم مع صفحات جغرافية مستقلة."],
  ["world-search", "البحث العالمي عن الطقس", "ابحث عن أي مدينة أو دولة وافتح قراءة الطقس العالمية."],
  ["global-weather", "قراءة الطقس العالمية", "صفحة الطقس العالمي المعتمدة على إحداثيات الموقع المختار."],
  ["weather-map", "خريطة الطقس التفاعلية", "خريطة تفاعلية لنقاط الطقس في الجزائر والعالم."],
  ["alerts", "الإنذارات الجوية الرسمية في الجزائر", "بوابة اليقظة الجوية والنشرات الخاصة ومصادر الإنذار الرسمية."],
  ["favorites", "مدن الطقس المفضلة", "صفحة محلية لحفظ الولايات والمدن المفضلة."],
  ["climate-observatory", "المرصد المناخي الجزائري", "سجل مناخي يومي للولايات الجزائرية من بيانات NASA POWER."],
  ["agriculture-weather", "مؤشرات الطقس الزراعي", "مؤشرات الحرارة المتراكمة والأمطار والصقيع حسب الولاية."]
];
for (const [slug, title, description] of landingPages) {
  const canonical = siteRoot + slug + "/";
  const collection = directoryBySlug.get(slug);
  const structuredData = collection
    ? serializeJsonLd(collection.structuredData)
    : serializeJsonLd({ "@context": "https://schema.org", "@type": "WebPage", name: title, description, url: canonical, inLanguage: "ar-DZ" });
  const pageDescription = collection?.description || description;
  let landingContent = '<main dir="rtl" lang="ar"><section class="directory-hero"><span class="eyebrow">مرصد الأطلس · دليل جغرافي</span><h1>' + escapeHtml(title) + '</h1><p>' + escapeHtml(pageDescription) + '</p></section>';
  if (collection) {
    landingContent += '<section class="directory-shell"><div class="section-intro"><span>' + escapeHtml(collection.listName) + '</span><h2>' + escapeHtml(collection.name) + '</h2>' + collection.intro.map((paragraph) => '<p>' + escapeHtml(paragraph) + '</p>').join("") + '</div>' + renderDirectoryLinks(collection) + '</section>';
  } else if (slug === "world-search") {
    const featuredWorldCapitals = places.filter((place) => place.kind === "world-capital").slice(0, 15).map((place) =>
      '<li><a href="' + siteRoot + place.canonicalPath + '/">' + escapeHtml(place.displayName) + '</a> — ' + escapeHtml(place.country) + '</li>',
    ).join("");
    landingContent += '<section aria-labelledby="world-search-guide"><h2 id="world-search-guide">استكشف الطقس حسب المدينة والمنطقة</h2><p>تتيح أداة البحث العثور على المدن والدول بالاسم العربي أو اللاتيني، ثم فتح قراءة الطقس وفق الموقع الجغرافي. ويمكن الوصول مباشرة إلى الأدلة الجغرافية التالية:</p><ul><li><a href="' + siteRoot + 'world-capitals/">دليل عواصم العالم</a> — صفحات مستقلة لعواصم الدول</li><li><a href="' + siteRoot + 'arab-capitals/">دليل العواصم العربية</a> — 22 عاصمة عربية</li><li><a href="' + siteRoot + 'wilayas/">دليل الولايات الجزائرية</a> — 69 ولاية</li><li><a href="' + siteRoot + 'communes/">دليل البلديات الجزائرية</a> — صفحات مستقلة للبلديات</li></ul><h2>نماذج من المدن العالمية</h2><ul>' + featuredWorldCapitals + '</ul></section>';
  }
  landingContent += "</main>";
  const page = setSeo(template, { title: `${title} | مرصد الأطلس`, description: pageDescription, canonical })
    .replace("<body>", `<body><script type="application/ld+json">${structuredData}</script>`)
    .replace('<div id="root"></div>', '<div id="root">' + landingContent + "</div>");
  const indexablePage = !["global-weather", "favorites"].includes(slug);
  const safePage = indexablePage ? page : page.replace("</head>", '<meta name="robots" content="noindex,follow" /></head>');
  const output = path.join(dist, slug);
  await mkdir(output, { recursive: true });
  await writeFile(path.join(output, "index.html"), safePage);
}

await writeFile(path.join(dist, "sitemap.xml"), buildSitemap(siteRoot, places));
await writeFile(path.join(dist, "sitemap.html"), buildSitemapHtml(siteRoot, places));
const basePath = process.env.DEPLOY_TARGET === "github" ? "/meteo-dz/" : "/";
const manifest = { name: "الطقس الجزائري والعالمي — مرصد الأطلس", short_name: "مرصد الأطلس", description: "نشرات وتوقعات الطقس للولايات الجزائرية وعواصم العالم", id: basePath, start_url: basePath, scope: basePath, display: "standalone", dir: "rtl", lang: "ar", theme_color: "#0C5B8C", background_color: "#F5F0E6", icons: [{ src: `${basePath}icons/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any maskable" }, { src: `${basePath}icons/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any maskable" }, { src: `${basePath}favicon.svg`, sizes: "any", type: "image/svg+xml", purpose: "any" }], shortcuts: [{ name: "الولايات الجزائرية", short_name: "الولايات", url: `${basePath}wilayas/` }, { name: "البلديات الجزائرية", short_name: "البلديات", url: `${basePath}communes/` }, { name: "العواصم العالمية", short_name: "العواصم", url: `${basePath}world-capitals/` }, { name: "البحث العالمي", short_name: "البحث", url: `${basePath}world-search/` }, { name: "خريطة الطقس", short_name: "الخريطة", url: `${basePath}weather-map/` }] };
await writeFile(path.join(dist, "manifest.webmanifest"), JSON.stringify(manifest, null, 2));
await writeFile(path.join(dist, "robots.txt"), `User-agent: *\nAllow: ${basePath}\nDisallow: ${basePath}api/\nSitemap: ${siteRoot}sitemap.xml\n`);

console.log(`Generated ${places.length} unique place pages, ${landingPages.length} landing pages, copied city photography, and ${sitemapUrls(siteRoot, places).length} indexable sitemap URLs.`);

async function ensureGtmOnEveryHtml(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const filePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await ensureGtmOnEveryHtml(filePath);
      continue;
    }
    if (!entry.isFile() || !entry.name.endsWith(".html")) continue;
    let html = await readFile(filePath, "utf8");
    const loaderCount = html.split("https://www.googletagmanager.com/gtm.js").length - 1;
    const noScriptCount = html.split("https://www.googletagmanager.com/ns.html").length - 1;
    if (loaderCount > 1 || noScriptCount > 1) {
      throw new Error("Duplicate GTM installation detected in " + path.relative(dist, filePath));
    }
    if (loaderCount === 0) {
      if (!html.includes("</head>")) throw new Error("HTML head is missing in " + filePath);
      html = html.replace("</head>", gtmHead + "</head>");
    }
    if (noScriptCount === 0) {
      if (!html.includes("<body")) throw new Error("HTML body is missing in " + filePath);
      html = html.replace(/<body[^>]*>/, (bodyTag) => bodyTag + gtmNoScript);
    }
    await writeFile(filePath, html);
  }
}

await ensureGtmOnEveryHtml(dist);
console.log("Verified the single GTM-WGLLH4S2 container on every generated HTML page.");
