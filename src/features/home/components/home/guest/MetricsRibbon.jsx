/**
 * Dải số liệu nổi bật (số người học, bài học…).
 */
import React from 'react';
import { BookOpen, Clock3, Globe2, Mic2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function MetricsRibbon() {
  const { t } = useTranslation('home');
  const metrics = [
    { icon: BookOpen, label: t('metrics.courses'), detail: t('metrics.coursesDetail') },
    { icon: Mic2, label: t('metrics.skills'), detail: t('metrics.skillsDetail') },
    { icon: Clock3, label: t('metrics.daily'), detail: t('metrics.dailyDetail') },
    { icon: Globe2, label: t('metrics.culture'), detail: t('metrics.cultureDetail') },
  ];

  return (
    <section className="guest-home__highlights" aria-label={t('metrics.ariaLabel')}>
      <div className="guest-home__container guest-home__highlight-grid">
        {metrics.map(({ icon: Icon, label, detail }) => (
          <article key={label}>
            <span aria-hidden="true"><Icon size={23} /></span>
            <div><strong>{label}</strong><p>{detail}</p></div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default MetricsRibbon;
