import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { ALGERIAN_CITIES, type AlgerianCity } from "@/data/cities";
import { loadAlgerianCommunes, type AlgerianCommune } from "@/data/communes";

type Props = { city: AlgerianCity; commune?: AlgerianCommune };

function distanceKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const radians = (value: number) => value * Math.PI / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function PlaceContext({ city, commune }: Props) {
  const [communes, setCommunes] = useState<AlgerianCommune[]>([]);
  useEffect(() => {
    let active = true;
    loadAlgerianCommunes().then((items) => { if (active) setCommunes(items); }).catch(() => {});
    return () => { active = false; };
  }, []);

  const wilaya = useMemo(
    () => ALGERIAN_CITIES.find((item) => item.slug === (commune?.wilayaSlug || city.slug)),
    [city.slug, commune?.wilayaSlug],
  );
  const childCommunes = useMemo(
    () => communes.filter((item) => item.wilayaId === String(city.code).padStart(2, "0")),
    [communes, city.code],
  );
  const nearby = useMemo(() => {
    if (!commune) return [];
    return communes
      .filter((item) => item.wilayaId === commune.wilayaId && item.slug !== commune.slug)
      .map((item) => ({ ...item, distanceKm: distanceKm(commune, item) }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 5);
  }, [commune, communes]);

  if (!commune && (!city.administrativeLevel || city.administrativeLevel === "wilaya")) {
    const sourceCount = childCommunes.reduce((sum, item) => sum + item.locations.length, 0);
    return (
      <section className="dashboard-shell place-context" aria-labelledby="place-context-title">
        <div className="section-intro">
          <span>الموقع الجغرافي والبيانات الإدارية</span>
          <h2 id="place-context-title">معلومات جغرافية عن ولاية {city.name}</h2>
          <p>تقع ولاية {city.name} ضمن {city.region} في الجزائر. ترتبط صفحة الولاية بصفحات البلديات التابعة لها، وتُبنى هذه المعلومات من سجل الولايات والبلديات والإحداثيات المعتمد في المشروع.</p>
          <p>يضم الدليل {childCommunes.length} صفحة بلدية canonical تمثل {sourceCount} سجلًا جغرافيًا. يمكن فتح صفحة كل بلدية لمراجعة موقعها ورمزها البريدي وقراءة الطقس المرتبطة بإحداثياتها.</p>
        </div>
        <dl className="place-facts-grid">
          <div><dt>الرمز الإداري</dt><dd>{city.code}</dd></div>
          <div><dt>مفتاح الهاتف</dt><dd>{city.phone_code || "غير متوفر"}</dd></div>
          <div><dt>النطاق الجغرافي</dt><dd>{city.region}</dd></div>
          <div><dt>التصنيف الساحلي</dt><dd>{city.coastal ? "ساحلية" : "غير مصنفة ساحلية في سجل المشروع"}</dd></div>
          <div><dt>الإحداثيات المرجعية</dt><dd>{city.latitude}, {city.longitude}</dd></div>
          <div><dt>صفحات البلديات</dt><dd>{childCommunes.length}</dd></div>
        </dl>
        {childCommunes.length > 0 && <nav aria-label={"بلديات ولاية " + city.name} className="place-context-links">
          <h3>الانتقال إلى بلديات ولاية {city.name}</h3>
          <ul>{childCommunes.map((item) => <li key={item.slug}><Link href={"/communes/" + item.slug + "/"}>{item.name} ({item.name_fr})</Link></li>)}</ul>
        </nav>}
      </section>
    );
  }

  if (!commune || !wilaya) return null;
  return (
    <section className="dashboard-shell place-context" aria-labelledby="place-context-title">
      <div className="section-intro">
        <span>الموقع الجغرافي والبيانات الإدارية</span>
        <h2 id="place-context-title">معلومات جغرافية عن بلدية {commune.name}</h2>
        <p>تقع بلدية {commune.name} ضمن ولاية <Link href={"/wilayas/" + wilaya.slug + "/"}>{wilaya.name}</Link> في نطاق {wilaya.region}. توفر الصفحة روابط مباشرة بين البلدية وولايتها والبلديات المجاورة جغرافيًا.</p>
        <p>يتضمن سجل البلدية {commune.locations.length} موقعًا جغرافيًا مستقلًا{commune.postCode ? "، والرمز البريدي المسجل هو " + commune.postCode : ""}. تُحفظ إحداثيات كل سجل على حدة لتجنب دمج المواقع المختلفة في نقطة واحدة.</p>
      </div>
      <dl className="place-facts-grid">
        <div><dt>الولاية</dt><dd><Link href={"/wilayas/" + wilaya.slug + "/"}>{wilaya.name}</Link></dd></div>
        <div><dt>الرمز البريدي</dt><dd>{commune.postCode || "غير متوفر"}</dd></div>
        <div><dt>النطاق الجغرافي</dt><dd>{wilaya.region}</dd></div>
        <div><dt>عدد سجلات المواقع</dt><dd>{commune.locations.length}</dd></div>
        <div><dt>الإحداثيات المرجعية</dt><dd>{commune.latitude}, {commune.longitude}</dd></div>
      </dl>
      {nearby.length > 0 && <nav aria-label={"بلديات قريبة من " + commune.name} className="place-context-links">
        <h3>بلديات قريبة جغرافيًا في ولاية {wilaya.name}</h3>
        <p>الترتيب حسب المسافة التقريبية بين الإحداثيات المرجعية، وليس حسب مسافة الطريق.</p>
        <ul>{nearby.map((item) => <li key={item.slug}><Link href={"/communes/" + item.slug + "/"}>{item.name} ({item.name_fr})</Link><span>نحو {item.distanceKm.toFixed(1)} كم</span></li>)}</ul>
      </nav>}
    </section>
  );
}
