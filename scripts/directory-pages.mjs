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
    description: "تابع حالة الطقس في ولايات الجزائر الـ69 عبر صفحات محلية مستقلة تعرض درجات الحرارة الحالية وتوقعات الأيام القادمة والرياح والأمطار، مع روابط مباشرة لكل ولاية.",
    intro: ["يجمع هذا الدليل صفحات الطقس الخاصة بالولايات الجزائرية، لتصل إلى قراءة محلية مرتبطة بموقع الولاية بدل الاكتفاء بتوقع عام للبلاد.", "افتح صفحة الولاية لمراجعة درجات الحرارة الحالية وتوقعات الأيام القادمة والرياح والأمطار، ثم انتقل إلى صفحة أي بلدية متاحة داخل الولاية."],
    kind: "wilaya",
    listName: "صفحات الطقس في الولايات الجزائرية",
  },
  {
    slug: "wilayas",
    name: "ولايات الجزائر الـ69",
    description: "تصفح دليل الولايات الجزائرية الـ69، وتعرّف على صفحات الطقس المحلية لكل ولاية مع روابط مباشرة للبلديات والمناطق التابعة ومعلومات الموقع الجغرافي.",
    intro: ["يضم الدليل الولايات الجزائرية الـ69 في قائمة موحدة، مع رابط ثابت لكل ولاية يسهل الوصول إليه ومشاركته والعودة إليه.", "تساعدك صفحات الولايات على متابعة الطقس المحلي، كما تربطك بالبلديات التابعة وبالأدلة الجغرافية الأخرى داخل مرصد الأطلس."],
    kind: "wilaya",
    listName: "قائمة الولايات الجزائرية",
  },
  {
    slug: "communes",
    name: "دليل البلديات الجزائرية",
    description: "ابحث عن بلديات الجزائر حسب الاسم أو الولاية، وافتح صفحة مستقلة لكل بلدية لمتابعة درجات الحرارة والتوقعات والرياح والأمطار وفق موقعها الجغرافي.",
    intro: ["يوفر دليل البلديات مدخلًا للبحث حسب اسم البلدية أو الولاية، مع صفحات جغرافية مستقلة وروابط مباشرة إلى قراءة الطقس المحلية.", "عند وجود أكثر من سجل جغرافي للبلدية نفسها، تجمع الصفحة المواقع التابعة لها وتحافظ على إحداثيات كل موقع وقراءة الطقس الخاصة به بصورة مستقلة."],
    kind: "commune",
    listName: "قائمة البلديات الجزائرية",
  },
  {
    slug: "arab-capitals",
    name: "طقس عواصم الدول العربية",
    description: "اكتشف الطقس في 22 عاصمة عربية، وابحث باسم العاصمة أو الدولة للوصول إلى صفحة مستقلة تعرض الموقع الجغرافي وروابط متابعة حالة الطقس والتوقعات.",
    intro: ["يغطي هذا الدليل 22 عاصمة عربية، ويربط كل عاصمة بصفحتها الجغرافية المستقلة لتسهيل الوصول إلى معلومات الطقس حسب المدينة والدولة.", "استخدم البحث باسم العاصمة أو الدولة، ثم افتح الصفحة المخصصة لمتابعة حالة الطقس والتوقعات وفق إحداثيات المدينة."],
    kind: "arab-capital",
    listName: "قائمة العواصم العربية",
  },
  {
    slug: "world-capitals",
    name: "طقس عواصم العالم",
    description: "تصفح دليل الطقس في 195 عاصمة حول العالم، وابحث بالعربية أو الإنجليزية أو باسم الدولة للوصول إلى صفحة مستقلة لكل عاصمة وموقعها الجغرافي.",
    intro: ["يجمع الدليل 195 عاصمة عالمية ضمن صفحات مستقلة مرتبطة بالدولة والموقع الجغرافي، مع روابط مباشرة لكل مدينة.", "يمكنك البحث بالاسم العربي أو الإنجليزي أو باسم الدولة للوصول إلى العاصمة المقصودة، ثم فتح صفحة الطقس الخاصة بها."],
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
    description: "تابع حالة الطقس في الجزائر والولايات والبلديات، واستكشف عواصم الدول العربية والعالمية عبر صفحات محلية مستقلة تعرض درجات الحرارة والتوقعات والرياح والأمطار ومعلومات الموقع.",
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
