/** Build factual, place-specific copy from the repository's geographic source data. */
const radians = (value) => value * Math.PI / 180;

export function distanceKm(a, b) {
  const lat1 = Number(a.latitude);
  const lon1 = Number(a.longitude);
  const lat2 = Number(b.latitude);
  const lon2 = Number(b.longitude);
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return Infinity;
  const dLat = radians(lat2 - lat1);
  const dLon = radians(lon2 - lon1);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function buildPlaceContent(place, places) {
  if (!place || !Array.isArray(places)) throw new TypeError("A place and the complete place catalog are required.");

  if (place.kind === "wilaya") {
    const communes = places.filter((item) => item.kind === "commune" && item.wilayaSlug === place.slug);
    const sourceLocations = communes.reduce((total, item) => total + (item.locations?.length || 0), 0);
    const facts = [
      place.administrativeCode ? "الرمز الإداري: " + place.administrativeCode : "",
      place.region ? "النطاق الجغرافي: " + place.region : "",
      place.phoneCode ? "مفتاح الهاتف: " + place.phoneCode : "",
      place.coastal ? "التصنيف الجغرافي في سجل المشروع: ولاية ساحلية" : "",
      "عدد صفحات البلديات التابعة: " + communes.length,
      "عدد سجلات المواقع البلدية: " + sourceLocations,
      "الإحداثيات المرجعية: " + place.latitude + "، " + place.longitude,
    ].filter(Boolean);
    const paragraphs = [
      "تقع ولاية " + place.displayName + " ضمن " + (place.region || "التقسيم الجغرافي المسجل للمشروع") + " في الجزائر. وتعرض هذه الصفحة " + communes.length + " صفحة بلدية مستقلة مرتبطة بالولاية، اعتمادًا على سجل البلديات والإحداثيات المحفوظ في المشروع.",
      "تجمع بيانات الولاية بين الرمز الإداري " + (place.administrativeCode || "غير المسجل") + " ومفتاح الهاتف " + (place.phoneCode || "غير المسجل") + " والإحداثيات المرجعية " + place.latitude + "، " + place.longitude + ". ويتيح دليل البلديات الانتقال إلى صفحات المواقع التابعة دون تغيير عناوينها الأساسية.",
    ];
    return { facts, paragraphs, communes, nearby: [] };
  }

  if (place.kind === "commune") {
    const parent = places.find((item) => item.kind === "wilaya" && item.slug === place.wilayaSlug);
    if (!parent) throw new Error("Missing parent wilaya for " + place.canonicalPath);
    const locations = Array.isArray(place.locations) ? place.locations : [];
    const facts = [
      "الولاية: " + parent.displayName,
      parent.region ? "النطاق الجغرافي للولاية: " + parent.region : "",
      place.postCode ? "الرمز البريدي: " + place.postCode : "",
      "عدد سجلات المواقع والإحداثيات: " + locations.length,
      "الإحداثيات المرجعية: " + place.latitude + "، " + place.longitude,
    ].filter(Boolean);
    const peers = places
      .filter((item) => item.kind === "commune" && item.wilayaSlug === place.wilayaSlug && item.slug !== place.slug)
      .map((item) => ({ ...item, distanceKm: distanceKm(place, item) }))
      .filter((item) => Number.isFinite(item.distanceKm))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 5);
    const paragraphs = [
      "تقع بلدية " + place.displayName + " ضمن ولاية " + parent.displayName + (parent.region ? " في نطاق " + parent.region : "") + ". ترتبط هذه الصفحة بسجل البلدية في بيانات المشروع، وتوفر رابطًا مباشرًا إلى صفحة الولاية ودليل البلديات.",
      "يتضمن السجل " + locations.length + " " + (locations.length === 1 ? "موقعًا جغرافيًا" : "مواقع جغرافية") + " مرتبطًا باسم البلدية،" + (place.postCode ? " والرمز البريدي المسجل هو " + place.postCode + "." : " مع الإحداثيات المرجعية المحفوظة.") + " وعند تعدد السجلات تُعرض نقاطها بصورة منفصلة حتى لا تُدمج إحداثياتها في نقطة واحدة.",
    ];
    return { facts, paragraphs, communes: [], nearby: peers, parent };
  }

  return { facts: [], paragraphs: [], communes: [], nearby: [] };
}
