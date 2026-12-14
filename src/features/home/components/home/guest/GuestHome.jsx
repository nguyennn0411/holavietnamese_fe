/**
 * Trang chủ cho khách: banner, bài học thử, văn hóa, cách học, kêu gọi đăng ký.
 */
import { stopVietnameseSpeech } from '@/utils/speech';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Check } from 'lucide-react';
import { BANNER_PLACEMENTS } from '@/config/siteContentDefaults';
import { ROUTES } from '@/constants/routes';
import { localizedSiteField, resolveBannerImage, useSiteContent } from '@/features/admin/context/SiteContentContext';
import { AmbientWatermark } from '@/features/home/components/home/common/HeritageWatermark';
import { BannerAction } from '@/features/home/components/home/hero/HeroSlideContent';
import { GamifiedRoadmapTeaser } from '@/features/home/components/home/guest/GamifiedRoadmapTeaser';
import { HeroInteractiveWidget, MINI_LESSON_SCENARIO_COUNT } from '@/features/home/components/home/guest/HeroInteractiveWidget';
import { GuestTrialCoursesSection } from '@/features/home/components/home/guest/GuestTrialCoursesSection';
import { MetricsRibbon } from '@/features/home/components/home/guest/MetricsRibbon';
import { BentoGridSection } from '@/features/home/components/home/guest/BentoGridSection';
import { CallToActionBanner } from '@/features/home/components/home/guest/CallToActionBanner';
import { TRIAL_COURSE_SUMMARIES } from '@/features/learning/trial/data/trialCourseSummaries';
import './guest-home.css';

const TRIAL_COURSE_COUNT = TRIAL_COURSE_SUMMARIES.length;
const TRIAL_LESSON_COUNT = TRIAL_COURSE_SUMMARIES.reduce((sum, course) => sum + (course.totalLessons || 0), 0);

// Cuộn tới một khu trên trang.
function focusGuestSection(id) {
  const section = document.getElementById(id);
  section?.focus({ preventScroll: true });
  section?.scrollIntoView({ block: 'start' });
}

// Khu giới thiệu văn hóa.
function GuestCulture() {
  const { t, i18n } = useTranslation('home');
  const { getBanners } = useSiteContent();
  const language = i18n.resolvedLanguage || i18n.language;
  const banners = getBanners(BANNER_PLACEMENTS.GUEST_HOME);
  const fallbackImages = [
    '/design/hero/vietnam-pho-banner.jpg',
    '/design/hero/vietnam-hoi-an-banner.jpg',
    '/design/hero/vietnam-mid-autumn-banner.jpg',
  ];

  if (!banners.length) return null;

  return (
    <section id="culture" tabIndex={-1} className="guest-home__section guest-home__culture" aria-labelledby="guest-culture-title">
      <div className="guest-home__container">
        <div className="guest-home__culture-head">
          <div>
            <p className="guest-home__eyebrow">{t('guestLanding.cultureEyebrow')}</p>
            <h2 id="guest-culture-title">{t('guestLanding.cultureTitle')}</h2>
            <p className="guest-home__section-lead">{t('guestLanding.cultureLead')}</p>
          </div>
          <div className="guest-home__culture-links">
            <Link className="guest-home__culture-link" to="/culture">
              {t('guestLanding.allCultureTopics')} <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link className="guest-home__culture-link guest-home__culture-link--subtle" to="/explore-vietnam">
              {t('guestLanding.exploreVietnam')} <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <ul className="guest-home__culture-grid">
          {banners.slice(0, 3).map((banner, index) => {
            const image = resolveBannerImage(banner) || fallbackImages[index];
            return (
              <li key={banner.id ?? banner.code}>
                {image && (
                  <img
                    src={image}
                    alt={localizedSiteField(banner, 'imageAlt', language)}
                    loading="lazy"
                    decoding="async"
                  />
                )}
                <div className="guest-home__culture-copy">
                  <p className="guest-home__photo-label">{localizedSiteField(banner, 'photoLabel', language)}</p>
                  <h3>{localizedSiteField(banner, 'title', language)}</h3>
                  <p>{localizedSiteField(banner, 'description', language)}</p>
                  {banner.actionTarget !== '/welcome' && (
                    <BannerAction banner={banner} label={localizedSiteField(banner, 'actionLabel', language)} />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

// Khu "cách học".
function GuestHowItWorks() {
  const { t } = useTranslation('home');

  return (
    <section id="how-it-works" tabIndex={-1} className="guest-home__section guest-home__how" aria-labelledby="guest-how-title">
      <div className="guest-home__container">
        <p className="guest-home__eyebrow">{t('guestLanding.howEyebrow')}</p>
        <h2 id="guest-how-title">{t('guestLanding.howTitle')}</h2>
        {t('guestLanding.howLead') && <p className="guest-home__section-lead">{t('guestLanding.howLead')}</p>}
        <ol className="guest-home__steps">
          {[0, 1, 2].map((index) => (
            <li key={index}>
              <span className="guest-home__step-number">0{index + 1}</span>
              <h3>{t(`guestLanding.howSteps.${index}.title`)}</h3>
              <p>{t(`guestLanding.howSteps.${index}.description`)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// Trang chủ khách.
export function GuestHome() {
  const { t } = useTranslation('home');
  const { hash, key } = useLocation();
  const [scenario, setScenario] = useState('coffee');

  function changeScenario(id) {
    if (id === scenario) return;
    stopVietnameseSpeech();
    setScenario(id);
  }

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
      document.getElementById('main-content')?.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
      return undefined;
    }
    if (!['#mini-lesson', '#trial-courses', '#learning-path', '#features', '#culture', '#how-it-works'].includes(hash)) return undefined;

    const frame = window.requestAnimationFrame(() => focusGuestSection(hash.slice(1)));
    return () => window.cancelAnimationFrame(frame);
  }, [hash, key]);

  return (
    <div className="guest-home">
      <section className="guest-home__hero" aria-labelledby="guest-home-title">
        <AmbientWatermark className="guest-home__watermark" />
        <div className="guest-home__container guest-home__hero-grid">
          <div className="guest-home__intro">
            <p className="guest-home__eyebrow">{t('guestLanding.heroEyebrow')}</p>
            <h1 id="guest-home-title">
              {t('guestLanding.title')} <em>{t('guestLanding.titleHighlight')}</em>
            </h1>
            <p className="guest-home__lead">{t('guestLanding.lead')}</p>
            <div className="guest-home__actions">
              <Link className="guest-home__button guest-home__button--primary" to={ROUTES.TRIAL}>
                {t('guestLanding.tryLesson')}
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link className="guest-home__button guest-home__button--outline" to="/#trial-courses">
                {t('guestLanding.exploreCourses')}
              </Link>
            </div>
            <p className="guest-home__note">
              <span><Check size={15} aria-hidden="true" />{t('guestLanding.noAccount')}</span>
              <span><Check size={15} aria-hidden="true" />{t('guestLanding.beginnerFriendly')}</span>
            </p>
            <dl className="guest-home__hero-stats">
              <div>
                <dt>{t('guestLanding.heroStats.courses')}</dt>
                <dd>{TRIAL_COURSE_COUNT}</dd>
              </div>
              <div>
                <dt>{t('guestLanding.heroStats.lessons')}</dt>
                <dd>{TRIAL_LESSON_COUNT}</dd>
              </div>
              <div>
                <dt>{t('guestLanding.heroStats.scenarios')}</dt>
                <dd>{MINI_LESSON_SCENARIO_COUNT}</dd>
              </div>
            </dl>
          </div>
          <div className="guest-home__hero-stage">
            <div className="guest-home__hero-stage-bar">
              <span>{t('guestLanding.heroStageEyebrow')}</span>
              <small>{t('guestLanding.heroStageHint')}</small>
            </div>
            <HeroInteractiveWidget scenario={scenario} onScenarioChange={changeScenario} />
          </div>
        </div>
      </section>

      <MetricsRibbon />
      <GuestTrialCoursesSection />
      <GuestCulture />
      <div id="features" tabIndex={-1} className="guest-home__section guest-home__features">
        <div className="guest-home__container">
          <BentoGridSection />
        </div>
      </div>
      <GamifiedRoadmapTeaser />
      <GuestHowItWorks />
      <CallToActionBanner />
    </div>
  );
}

export default GuestHome;
