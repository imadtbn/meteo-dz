import "./Directories.css";
import { AdSlot } from "@/components/AdSlot";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, MapPin, Search } from "lucide-react";
import { Link } from "wouter";
import { ALGERIAN_CITIES } from "@/data/cities";
import { loadAlgerianCommunes, type AlgerianCommune } from "@/data/communes";
import { ARAB_CAPITALS } from "@/data/arab-capitals";
import worldCapitals from "../../../data/world-capitals.json";
import { PlaceIllustration } from "@/components/PlaceIllustration";
import { WilayaCard } from "@/components/WilayaCard";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { countryCodeForArabName, flagForCountry, getCapitalScene } from "@/lib/placeVisuals";
import { filterCommunes, filterWilayas } from "@/lib/citySearch";

function DirectorySearch({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label className="directory-search">
      <Search size={18} aria-hidden="true" />
      <span className="sr-only">بحث</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
    </label>
  );
}

export function WeatherDirectoryPage() {
  const [query, setQuery] = useState("");
  const results = useMemo(() => filterWilayas(ALGERIAN_CITIES, query), [query]);

  return (
    <main dir="rtl">
      <PublicHeader />
      <section className="directory-hero">
        <span className="eyebrow"><MapPin size={15} /> دليل الطقس · الجزائر</span>
        <h1>الطقس في ولايتك، من صفحة واحدة.</h1>
        <p>اختر الولاية لفتح صفحة طقس مستقلة بعنوان ثابت وتوقعات محلية قابلة للمشاركة.</p>
        <DirectorySearch value={query} onChange={setQuery} placeholder="ابحث باسم الولاية أو المنطقة أو الرمز" />
      </section>
      <AdSlot position="header" />
      <section className="directory-shell">
        <div className="section-intro">
          <span>دليل الصفحات الجوية</span>
          <h2>{results.length} مدينة وولاية</h2>
          <p>كل بطاقة تفتح صفحة الطقس الخاصة بالمدينة مباشرة، مع رابط ثابت يمكن الرجوع إليه أو مشاركته.</p><p>ابدأ باسم الولاية أو المنطقة، ثم انتقل إلى الصفحة المحلية لمراجعة حالة الطقس والتوقعات المتاحة. هذا الدليل يركز على الولايات الجزائرية ولا يستبدل النشرات والتحذيرات الرسمية.</p>
        </div>
        <div className="directory-grid directory-grid--visual">
          {results.map((city) => <WilayaCard key={city.slug} city={city} />)}
        </div>
        {results.length === 0 && <div className="empty-state">لا توجد ولاية مطابقة لهذا البحث.</div>}
      </section>
      <PublicFooter />
    </main>
  );
}

export function WilayasPage() {
  const [query, setQuery] = useState("");
  const results = useMemo(() => filterWilayas(ALGERIAN_CITIES, query), [query]);

  return (
    <main dir="rtl">
      <PublicHeader />
      <section className="directory-hero">
        <span className="eyebrow"><MapPin size={15} /> دليل الجزائر · 69 ولاية</span>
        <h1>اكتشف الطقس في كل ولاية.</h1>
        <p>مشاهد رمزية مستوحاة من طبيعة المناطق الجزائرية، مع رابط مباشر للقراءة الجوية والتوقعات.</p>
        <DirectorySearch value={query} onChange={setQuery} placeholder="ابحث باسم الولاية أو المنطقة أو الرمز" />
      </section>
      <AdSlot position="header" />
      <section className="directory-shell">
        <div className="section-intro">
          <span>01 — القائمة الوطنية</span>
          <h2>{results.length} ولاية مطابقة</h2>
          <p>الرسومات دلالية للمنطقة وليست صورًا فوتوغرافية للولاية.</p><p>تضم القائمة الولايات الجزائرية الـ69، وتوفر لكل ولاية صفحة طقس مستقلة. ويمكنك الانتقال من صفحة الولاية إلى دليل البلديات للوصول إلى معلومات أكثر تحديدًا حسب البلدية.</p>
        </div>
        <div className="directory-grid directory-grid--visual">
          {results.map((city) => <WilayaCard key={city.slug} city={city} />)}
        </div>
        {results.length === 0 && <div className="empty-state">لا توجد ولاية مطابقة لهذا البحث.</div>}
      </section>
      <PublicFooter />
    </main>
  );
}

export function ArabCapitalsPage() {
  const [query, setQuery] = useState("");
  const results = useMemo(() =>
    ARAB_CAPITALS.filter((item) =>
      (item.country + " " + item.capital + " " + item.englishName).toLocaleLowerCase("ar").includes(query.trim().toLocaleLowerCase("ar"))
    ), [query]);

  return (
    <main dir="rtl">
      <PublicHeader />
      <section className="directory-hero directory-hero--arab">
        <span className="eyebrow">مرصد الأطلس · 22 عاصمة عربية</span>
        <h1>جولة جوية بين العواصم العربية.</h1>
        <p>اكتشف العواصم برسومات رمزية وأعلام دولها، ثم افتح توقعات الطقس حسب إحداثيات كل مدينة.</p>
        <DirectorySearch value={query} onChange={setQuery} placeholder="ابحث باسم الدولة أو العاصمة" />
      </section>
      <AdSlot position="header" />
      <section className="directory-shell">
        <div className="section-intro">
          <span>01 — المجال العربي</span>
          <h2>{results.length} عاصمة مطابقة</h2>
          <p>الرسومات رمزية وليست صورًا حقيقية لمعالم العاصمة.</p><p>تغطي القائمة 22 عاصمة عربية، وتربط كل مدينة بالدولة التي تتبعها وبصفحتها الجغرافية المستقلة. ابحث باسم العاصمة أو الدولة لتصل إلى قراءة الطقس المحلية والتوقعات المرتبطة بإحداثيات المدينة.</p>
        </div>
        <div className="directory-grid directory-grid--visual">
          {results.map((item) => (
            <Link
              className="directory-card directory-card--visual"
              key={item.slug}
              href={"/arab-capitals/" + item.slug + "/"}
            >
              <PlaceIllustration scene={getCapitalScene(item.slug)} label={item.capital} badge={item.englishName} image={item.countryImages} />
              <span className="directory-card__body">
                <span className="directory-card__meta">
                  <span className="place-flag" aria-hidden="true">{flagForCountry(countryCodeForArabName(item.country))}</span>
                  {item.country}
                </span>
                <strong className="directory-card__title">{item.capital}</strong>
                <span className="directory-card__action">عرض نشرة الطقس <ArrowLeft size={17} aria-hidden="true" /></span>
              </span>
            </Link>
          ))}
        </div>
        {results.length === 0 && <div className="empty-state">لا توجد عاصمة مطابقة لهذا البحث.</div>}
      </section>
      <PublicFooter />
    </main>
  );
}

export function WorldCapitalsPage() {
  const [query, setQuery] = useState("");
  const results = useMemo(() => worldCapitals.filter((item) =>
    (item.country + " " + item.capital + " " + item.englishName).toLocaleLowerCase("ar").includes(query.trim().toLocaleLowerCase("ar"))
  ), [query]);

  return (
    <main dir="rtl">
      <PublicHeader />
      <section className="directory-hero directory-hero--arab">
        <span className="eyebrow">مرصد الأطلس · 195 عاصمة عالمية</span>
        <h1>الطقس في عواصم العالم.</h1>
        <p>تصفح عواصم الدول حسب البلد أو الاسم العربي والإنجليزي، وافتح صفحة الطقس المستقلة لكل موقع.</p>
        <DirectorySearch value={query} onChange={setQuery} placeholder="ابحث باسم الدولة أو العاصمة بالعربية أو الإنجليزية" />
      </section>
      <AdSlot position="header" />
      <section className="directory-shell">
        <div className="section-intro">
          <span>01 — الدليل العالمي</span>
          <h2>{results.length} عاصمة مطابقة</h2>
          <p>لكل عاصمة رابط مستقل ضمن هذا الدليل، حتى عندما تشترك في الاسم مع دليل الولايات أو العواصم العربية.</p><p>يشمل الدليل 195 عاصمة حول العالم، ويمكنك تصفية النتائج باسم الدولة أو الاسم العربي أو الإنجليزي. افتح صفحة العاصمة لمراجعة موقعها الجغرافي والوصول إلى نشرة الطقس الخاصة بها.</p>
        </div>
        <div className="directory-grid directory-grid--visual">
          {results.map((item) => (
            <Link className="directory-card directory-card--visual" key={item.slug} href={"/world-capitals/" + item.slug + "/"}>
              <PlaceIllustration scene="city" label={item.capital} badge={item.englishName} image={item.countryImages} />
              <span className="directory-card__body">
                <span className="directory-card__meta">
                  <span className="place-flag" aria-hidden="true">{flagForCountry(item.countryCode)}</span>
                  {item.country}
                </span>
                <strong className="directory-card__title">{item.capital}</strong>
                <span className="directory-card__action">عرض نشرة الطقس <ArrowLeft size={17} aria-hidden="true" /></span>
              </span>
            </Link>
          ))}
        </div>
        {results.length === 0 && <div className="empty-state">لا توجد عاصمة مطابقة لهذا البحث.</div>}
      </section>
      <PublicFooter />
    </main>
  );
}


export function CommunesPage() {
  const [communes, setCommunes] = useState<AlgerianCommune[]>([]);
  const [query, setQuery] = useState("");
  const [wilayaSlug, setWilayaSlug] = useState("all");
  const [visibleCount, setVisibleCount] = useState(36);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    loadAlgerianCommunes().then((records) => {
      if (active) setCommunes(records);
    }).catch((reason) => {
      if (active) setError(reason instanceof Error ? reason.message : "تعذر تحميل دليل البلديات.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const results = useMemo(
    () => filterCommunes(communes, query, wilayaSlug),
    [communes, query, wilayaSlug],
  );

  const retryLoad = () => {
    setLoading(true);
    setError("");
    loadAlgerianCommunes().then(setCommunes).catch((reason) => {
      setError(reason instanceof Error ? reason.message : "تعذر تحميل دليل البلديات.");
    }).finally(() => setLoading(false));
  };

  const changeQuery = (value: string) => {
    setQuery(value);
    setVisibleCount(36);
  };
  const changeWilaya = (value: string) => {
    setWilayaSlug(value);
    setVisibleCount(36);
  };

  return (
    <main dir="rtl">
      <PublicHeader />
      <section className="directory-hero directory-hero--communes">
        <span className="eyebrow"><MapPin size={15} aria-hidden="true" /> الدليل الوطني · صفحات البلديات</span>
        <h1>الطقس في بلديتك، من عنوانها إلى توقعاتها.</h1>
        <p>ابحث باسم البلدية أو الولاية أو الرمز البريدي. عند تكرار الاسم داخل الولاية، تجمع الصفحة المواقع وتعرض توقعات مستقلة لكل موقع.</p>
        <DirectorySearch value={query} onChange={changeQuery} placeholder="اسم البلدية، الاسم الفرنسي، أو الرمز البريدي" />
      </section>
      <AdSlot position="header" />
      <section className="directory-shell">
        <div className="section-intro">
          <span>01 — الدليل البلدي</span>
          <h2>{loading ? "جارٍ تجهيز دليل البلديات" : results.length.toLocaleString("ar-DZ") + " بلدية مطابقة"}</h2>
          <p>يمكنك تضييق النتائج حسب الولاية، ثم فتح بطاقة البلدية لمشاهدة الطقس المحلي.</p><p>تجمع الصفحات السجلات التي تخص البلدية نفسها داخل الولاية عند الحاجة، مع الاحتفاظ بالمواقع والإحداثيات المتعددة وعرض قراءة الطقس لكل موقع بصورة مستقلة.</p>
        </div>
        <div className="commune-directory-toolbar">
          <label className="commune-directory-select-wrap">
            <span>تصفية حسب الولاية</span>
            <select className="commune-directory-select" value={wilayaSlug} onChange={(event) => changeWilaya(event.target.value)}>
              <option value="all">كل الولايات الجزائرية</option>
              {ALGERIAN_CITIES.map((city) => <option key={city.slug} value={city.slug}>{city.name}</option>)}
            </select>
          </label>
          <span className="commune-directory-count" role="status" aria-live="polite">
            {loading ? "جارٍ تحميل البيانات…" : results.length.toLocaleString("ar-DZ") + " نتيجة"}
          </span>
        </div>
        {loading && <div className="loading-card" role="status">جارٍ تحميل قاعدة بيانات البلديات…</div>}
        {error && (
          <div className="empty-state" role="alert">
            <p>{error}</p>
            <button type="button" className="secondary-button" onClick={retryLoad}>إعادة المحاولة</button>
          </div>
        )}
        {!loading && !error && (
          <>
            <div className="commune-grid commune-grid--directory">
              {results.slice(0, visibleCount).map((commune) => (
                <Link key={commune.id} href={"/communes/" + commune.slug + "/"} className="commune-card">
                  <span className="commune-card__name">{commune.name}</span>
                  <small className="commune-card__latin">{commune.name_fr}</small>
                  <span className="commune-card__wilaya">{commune.wilayaName}</span>
                  <span className="commune-card__action">عرض توقعات الطقس <ArrowLeft size={15} aria-hidden="true" /></span>
                  <small className="commune-card__postcode">الرمز البريدي: {commune.postCode || "غير متاح"}</small>
                </Link>
              ))}
            </div>
            {results.length === 0 && <div className="empty-state" role="status">لا توجد بلدية مطابقة. جرّب اسماً آخر أو غيّر الولاية.</div>}
            {results.length > visibleCount && (
              <div className="region-actions">
                <button type="button" className="secondary-button" onClick={() => setVisibleCount((count) => count + 36)}>
                  إظهار المزيد ({(results.length - visibleCount).toLocaleString("ar-DZ")})
                </button>
              </div>
            )}
          </>
        )}
      </section>
      <PublicFooter />
    </main>
  );
}
