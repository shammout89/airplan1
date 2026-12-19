'use client';
import {Suspense, useEffect, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {t} from '../../lib/i18n';
import {useLanguage} from '../components/LanguageProvider';

function LessorPortalContent() {
  const {lang} = useLanguage();
  const params = useSearchParams();
  const token = params.get('token') || '';
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!token) { setError(t(lang, 'lp.missingToken', 'رمز البوابة مطلوب')); setLoading(false); return; }
    (async () => {
      try {
        const r = await fetch('/api/lessor-portal?token=' + encodeURIComponent(token));
        const j: any = await r.json();
        if (!r.ok) throw new Error(j.error);
        setData(j);
      } catch (e: any) { setError(e.message); }
      finally { setLoading(false); }
    })();
  }, [token, lang]);

  async function downloadCsv() {
    setDownloading(true);
    try {
      const r = await fetch('/api/lessor-portal?token=' + encodeURIComponent(token) + '&format=csv');
      const text = await r.text();
      if (!r.ok) throw new Error(text);
      const blob = new Blob([text], {type: 'text/csv'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'return-package.csv';
      a.click(); URL.revokeObjectURL(url);
    } catch (e: any) { setError(e.message); }
    finally { setDownloading(false); }
  }

  if (loading) return <div className="modulegrid"><p>{t(lang, 'common.loading', 'جارٍ التحميل…')}</p></div>;
  if (error) return <div className="modulegrid"><div className="error" role="alert">{error}</div></div>;
  if (!data?.package) return <div className="modulegrid"><p>{t(lang, 'lp.empty', 'لا توجد بيانات.')}</p></div>;
  const pkg = data.package;
  return <div className="modulegrid">
    <div className="programhero"><div><div className="eyebrow">LESSOR PORTAL</div><h2>{pkg.aircraftName}</h2><p>{t(lang, 'returnpkg.desc', 'حزمة الإرجاع للمؤجّر')}</p></div><span className={pkg.readiness?.ready ? 'badge ok' : 'badge soon'}>{pkg.readiness?.ready ? t(lang, 'returnpkg.ready', 'جاهز') : t(lang, 'returnpkg.notReady', 'غير جاهز')}</span></div>
    <section className="stats">
      <div className="stat"><div>{t(lang, 'returnpkg.adApplicable', 'توجيهات منطبقة')}</div><strong>{pkg.totals.adApplicable}</strong></div>
      <div className="stat"><div>{t(lang, 'returnpkg.adCompliant', 'ممتثلة')}</div><strong>{pkg.totals.adCompliant}</strong></div>
      <div className="stat"><div>{t(lang, 'returnpkg.adOverdue', 'متجاوزة')}</div><strong>{pkg.totals.adOverdue}</strong></div>
      <div className="stat"><div>{t(lang, 'returnpkg.components', 'مكوّنات مركبة')}</div><strong>{pkg.totals.components}</strong></div>
      <div className="stat"><div>{t(lang, 'returnpkg.evidence', 'شواهد منشورة')}</div><strong>{pkg.totals.evidencePublished}</strong></div>
    </section>
    <div className="opactions">
      <button type="button" className="secondary" onClick={downloadCsv} disabled={downloading}>{t(lang, 'returnpkg.download', 'تنزيل CSV')}</button>
    </div>
  </div>;
}

export default function LessorPortalPage() {
  return (
    <Suspense fallback={<div className="modulegrid"><p>{t('ar', 'common.loading', 'جارٍ التحميل…')}</p></div>}>
      <LessorPortalContent />
    </Suspense>
  );
}
