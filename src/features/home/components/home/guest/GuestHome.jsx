import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, BookOpen, Languages, MapPin, MessageCircle, ShoppingBag } from 'lucide-react';
import { BANNER_PLACEMENTS } from '@/config/siteContentDefaults';
import { ROUTES } from '@/constants/routes';
import { localizedSiteField, resolveBannerImage, useSiteContent } from '@/features/admin/context/SiteContentContext';
import { AmbientWatermark } from '@/features/home/components/home/common/HeritageWatermark';
import { BannerAction } from '@/features/home/components/home/hero/HeroSlideContent';
import { GamifiedRoadmapTeaser } from '@/features/home/components/home/guest/GamifiedRoadmapTeaser';
import { HeroInteractiveWidget } from '@/features/home/components/home/guest/HeroInteractiveWidget';
import { GuestTonePractice } from '@/features/home/components/home/guest/GuestTonePractice';
import { GuestTrialCoursesSection } from '@/features/home/components/home/guest/GuestTrialCoursesSection';
import { AnimatedMarquee, HeroBannerSlider } from '@/features/home/components/home/hero';
import { LiveLearnerPulse } from '@/features/home/components/home/hero/LiveLearnerPulse';
import { ShiningAnnouncementPill } from '@/features/home/components/home/hero/ShiningAnnouncementPill';
import { GuestCulturalStrip } from '@/features/home/components/home/guest/GuestCulturalStrip';
import { MetricsRibbon } from '@/features/home/components/home/guest/MetricsRibbon';
import { BentoGridSection } from '@/features/home/components/home/guest/BentoGridSection';
import { ExpatTestimonials } from '@/features/home/components/home/guest/ExpatTestimonials';
import { CallToActionBanner } from '@/features/home/components/home/guest/CallToActionBanner';
import { BuffaloMascot, MascotSpeechBubble } from '@/shared/components/mascot';
import './guest-home.css';

const GUEST_SITUATIONS = [
  { id: 'directions', icon: MapPin },
  { id: 'prices', icon: ShoppingBag },
  { id: 'greetings', icon: MessageCircle },
];

function focusGuestSection(id) {
  const section = document.getElementById(id);
  section?.focus({ preventScroll: true });
  section?.scrollIntoView({ block: 'start' });
}

function GuestSituations({ onStart }) {
  const { t } = useTranslation('home');

  return (
    <section className="guest-home__section guest-home__situations" aria-labelledby="guest-situations-title">
      <div className="guest-home__container">
        <h2 id="guest-situations-title">{t('guestLanding.situationsTitle')}</h2>
        <ul>
          {GUEST_SITUATIONS.map(({ id, icon: Icon }) => (
            <li key={id}>
              <button type="button" className="secondary guest-situation-card" onClick={() => onStart(id)}>
                <span className="guest-situation-card__icon" aria-hidden="true"><Icon size={24} /></span>
                <span>
                  <strong>{t('guestLanding.situationCards.' + id + '.title')}</strong>
                  <span>{t('guestLanding.situationCards.' + id + '.description')}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function GuestCulture() {
  const { t, i18n } = useTranslation('home');
  const { getBanners } = useSiteContent();
  const language = i18n.resolvedLanguage || i18n.language;
  const banners = getBanners(BANNER_PLACEMENTS.GUEST_HOME);

  if (!banners.length) return null;

  return (
    <section id="culture" tabIndex={-1} className="guest-home__section guest-home__culture" aria-labelledby="guest-culture-title">
      <div className="guest-home__container">
        <h2 id="guest-culture-title">{t('guestLanding.cultureTitle')}</h2>
        <p className="guest-home__section-lead">{t('guestLanding.cultureLead')}</p>
        <HeroBannerSlider headingAs="h3" eager={false} />
        <details className="guest-home__disclosure">
          <summary>{t('guestLanding.allCultureTopics')}</summary>
          <ul className="guest-home__culture-grid">
          {banners.map((banner) => {
            const image = resolveBannerImage(banner);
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
        </details>
      </div>
    </section>
  );
}

export function GuestHome() {
  const { t } = useTranslation('home');
  const { hash, key } = useLocation();
  const [scenario, setScenario] = useState('coffee');

  function changeScenario(id) {
    if (id === scenario) return;
    window.speechSynthesis?.cancel();
    setScenario(id);
  }

  function startScenario(id) {
    changeScenario(id);
    window.requestAnimationFrame(() => focusGuestSection('mini-lesson'));
  }

  useEffect(() => {
    // "Trang chủ" links to "/" without a section: go back to the top, also when the
    // pathname did not change (already on "/" or coming from "/#learning-path").
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
      document.getElementById('main-content')?.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
      return undefined;
    }
    if (!['#mini-lesson', '#trial-courses', '#learning-path', '#features', '#culture', '#testimonials'].includes(hash)) return undefined;

    const frame = window.requestAnimationFrame(() => focusGuestSection(hash.slice(1)));
    return () => window.cancelAnimationFrame(frame);
  }, [hash, key]);

  return (
    <div className="guest-home">
      <section className="guest-home__hero" aria-labelledby="guest-home-title">
        <AmbientWatermark className="guest-home__watermark" />
        <div className="guest-home__container guest-home__hero-grid">
          <div className="guest-home__intro">
            <h1 id="guest-home-title">
              {t('guestLanding.title')} <em>{t('guestLanding.titleHighlight')}</em>
            </h1>
            <p className="guest-home__lead">{t('guestLanding.lead')}</p>
            <div className="guest-home__actions">
              <Link className="guest-home__button guest-home__button--primary" to={ROUTES.TRIAL}>
                {t('guestLanding.tryLesson')}
              </Link>
              <Link className="guest-home__inline-link" to="/#learning-path">
                {t('guestLanding.viewRoadmap')}
              </Link>
            </div>
            <p className="guest-home__note">
              {t('guestLanding.noAccount')}
              <Link className="guest-home__inline-link" to="/#features">{t('guestLanding.toolsLink')}</Link>
            </p>
          </div>
          <HeroInteractiveWidget scenario={scenario} onScenarioChange={changeScenario} />
        </div>
      </section>

      <GuestTrialCoursesSection />
      <GuestSituations onStart={startScenario} />
      <GuestTonePractice />
      <MetricsRibbon />
      <div id="features" tabIndex={-1} className="guest-home__section guest-home__features">
        <div className="guest-home__container">
          <BentoGridSection />
        </div>
      </div>
      <GamifiedRoadmapTeaser />
      <GuestCulturalStrip />
      <div className="guest-home__container guest-home__updates">
        <ShiningAnnouncementPill />
        <LiveLearnerPulse />
      </div>
      <GuestCulture />
      <AnimatedMarquee />
      <section className="nghe-guest-intro" aria-labelledby="nghe-guest-title">
        <div className="nghe-guest-intro__card">
          <div className="nghe-guest-intro__stage">
            <div className="nghe-guest-intro__bubble">
              <MascotSpeechBubble arrow="bottom">
                {t('mascot.greeting')}
              </MascotSpeechBubble>
            </div>
            <div className="nghe-guest-intro__pedestal">
              <BuffaloMascot
                variant="welcome"
                size="large"
                animated
                accessibilityLabel={t('mascot.alt')}
              />
            </div>
          </div>

          <div className="nghe-guest-intro__content">
            <div className="nghe-guest-intro__eyebrow">
              <span>{t('mascot.kicker')}</span>
            </div>
            <h2 id="nghe-guest-title">{t('mascot.title')}</h2>
            <p>{t('mascot.description')}</p>
            <div className="nghe-guest-intro__actions">
              <Link to="/welcome" className="nghe-guest-intro__cta">
                <span>{t('mascot.action')}</span>
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </section>
      <div id="testimonials" tabIndex={-1} className="guest-home__section">
        <div className="guest-home__container">
          <ExpatTestimonials />
        </div>
      </div>

      <CallToActionBanner />
      <div className="guest-home__container guest-home__public-links">
        <Link to="/alphabet"><Languages aria-hidden="true" size={19} /> {t('navigation:alphabet')}</Link>
        <Link to="/blog"><BookOpen aria-hidden="true" size={19} /> {t('navigation:blog')}</Link>
        <Link to="/register" state={{ from: '/onboarding/reason' }}>{t('guestLanding.createAccount')}</Link>
      </div>
    </div>
  );
}

export default GuestHome;
