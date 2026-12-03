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
      <section className="dashboard-shell" aria-labelledby="place-context-title">
        <div className="section-intro">
          <span>الموقع الجغرافي والبيانات الإدارية</span>
          <h2 id="place-context-title">معلومات جغرافية عن ولاية {city.name}</h2>
          <p>تقع ولاية {city.name} ضمن {city.region} في الجزائر. ترتبط صفحة الولاية بصفحات البلديات التابعة لها، وتُبنى هذه المعلومات من سجل الولايات والبلديات والإحداثيات المعتمد في المشروع.</p>
          <p>يضم الدليل {childCommunes.length} صفحة بلدية canonical تمثل {sourceCount} سجلًا جغرافيًا. يمكن فتح صفحة كل بلدية لمراجعة موقعها ورمزها البريدي وقراءة الطقس المرتبطة بإحداثياتها.</p>
        </div>
        <dl className="commune-grid">
          <div className="commune-card"><dt className="commune-card__name">الرمز الإداري</dt><dd className="commune-card__latin">{city.code}</dd></div>
          <div className="commune-card"><dt className="commune-card__name">مفتاح الهاتف</dt><dd className="commune-card__latin">{city.phone_code || "غير متوفر"}</dd></div>
          <div className="commune-card"><dt className="commune-card__name">النطاق الجغرافي</dt><dd className="commune-card__latin">{city.region}</dd></div>
          <div className="commune-card"><dt className="commune-card__name">التصنيف الساحلي</dt><dd className="commune-card__latin">{city.coastal ? "ساحلية" : "غير مصنفة ساحلية في سجل المشروع"}</dd></div>
          <div className="commune-card"><dt className="commune-card__name">الإحداثيات المرجعية</dt><dd className="commune-card__latin">{city.latitude}, {city.longitude}</dd></div>
          <div className="commune-card"><dt className="commune-card__name">صفحات البلديات</dt><dd className="commune-card__latin">{childCommunes.length}</dd></div>
        </dl>
        {childCommunes.length > 0 && <nav aria-label={"بلديات ولاية " + city.name} className="city-related-links">
          <h3>الانتقال إلى بلديات ولاية {city.name}</h3>
          <ul>{childCommunes.map((item) => <li key={item.slug}><Link href={"/communes/" + item.slug + "/"}>{item.name} ({item.name_fr})</Link></li>)}</ul>
        </nav>}
      </section>
    );
  }

  if (!commune || !wilaya) return null;
  return (
    <section className="dashboard-shell" aria-labelledby="place-context-title">
      <div className="section-intro">
        <span>الموقع الجغرافي والبيانات الإدارية</span>
        <h2 id="place-context-title">معلومات جغرافية عن بلدية {commune.name}</h2>
        <p>تقع بلدية {commune.name} ضمن ولاية <Link href={"/wilayas/" + wilaya.slug + "/"}>{wilaya.name}</Link> في نطاق {wilaya.region}. توفر الصفحة روابط مباشرة بين البلدية وولايتها والبلديات المجاورة جغرافيًا.</p>
        <p>يتضمن سجل البلدية {commune.locations.length} موقعًا جغرافيًا مستقلًا{commune.postCode ? "، والرمز البريدي المسجل هو " + commune.postCode : ""}. تُحفظ إحداثيات كل سجل على حدة لتجنب دمج المواقع المختلفة في نقطة واحدة.</p>
      </div>
      <dl className="commune-grid">
        <div className="commune-card"><dt className="commune-card__name">الولاية</dt><dd className="commune-card__latin"><Link href={"/wilayas/" + wilaya.slug + "/"}>{wilaya.name}</Link></dd></div>
        <div className="commune-card"><dt className="commune-card__name">الرمز البريدي</dt><dd className="commune-card__latin">{commune.postCode || "غير متوفر"}</dd></div>
        <div className="commune-card"><dt className="commune-card__name">النطاق الجغرافي</dt><dd className="commune-card__latin">{wilaya.region}</dd></div>
        <div className="commune-card"><dt className="commune-card__name">عدد سجلات المواقع</dt><dd className="commune-card__latin">{commune.locations.length}</dd></div>
        <div className="commune-card"><dt className="commune-card__name">الإحداثيات المرجعية</dt><dd className="commune-card__latin">{commune.latitude}, {commune.longitude}</dd></div>
      </dl>
      {nearby.length > 0 && <nav aria-label={"بلديات قريبة من " + commune.name} className="city-related-links">
        <h3>بلديات قريبة جغرافيًا في ولاية {wilaya.name}</h3>
        <p>الترتيب حسب المسافة التقريبية بين الإحداثيات المرجعية، وليس حسب مسافة الطريق.</p>
        <ul>{nearby.map((item) => <li key={item.slug}><Link href={"/communes/" + item.slug + "/"}>{item.name} ({item.name_fr})</Link><span>نحو {item.distanceKm.toFixed(1)} كم</span></li>)}</ul>
      </nav>}
    </section>
  );
}
