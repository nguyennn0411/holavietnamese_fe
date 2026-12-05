import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/**
 * Formats the CTA title to elegantly highlight the cultural core phrase
 * while maintaining strict WCAG AA contrast against warm light theme backgrounds.
 */
function renderHighlightedTitle(titleText) {
  if (!titleText || typeof titleText !== 'string') return titleText;

  // Vietnamese: highlight "nói tiếng Việt"
  if (titleText.includes('nói tiếng Việt')) {
    const parts = titleText.split('nói tiếng Việt');
    return (
      <>
        {parts[0]}
        <span className="text-[#F97316] inline-block font-black tracking-tight">
          nói tiếng Việt
        </span>
        {parts[1] || ''}
      </>
    );
  }

  // English: highlight "with confidence"
  if (titleText.includes('with confidence')) {
    const parts = titleText.split('with confidence');
    return (
      <>
        {parts[0]}
        <span className="text-[#F97316] inline-block font-black tracking-tight">
          with confidence
        </span>
        {parts[1] || ''}
      </>
    );
  }

  return titleText;
}

/**
 * Modern, luminous, high-converting Call-to-Action Hero Section.
 * Designed with warm ivory/cream background, subtle Dong Son bronze drum watermark,
 * and high-contrast accessible typography for international EdTech standards.
 */
export function CallToActionBanner() {
  const { t } = useTranslation('home');

  const title = t('cta.title');
  const eyebrow = t('cta.eyebrow');
  const description = t('cta.description');
  const primaryText = t('cta.primary');
  const secondaryText = t('cta.secondary');

  return <section className="guest-home__cta-section" aria-label="Call to action">
    <div className="guest-home__container">
      <div className="guest-home__cta-panel">
        <div>
          <p className="guest-home__eyebrow">{eyebrow}</p>
          <h2>{renderHighlightedTitle(title)}</h2>
          <p>{description}</p>
        </div>
        <div className="guest-home__cta-actions">
          <Link to="/welcome" className="guest-home__button guest-home__button--light">{primaryText}<ArrowRight size={18} /></Link>
          <Link to="/#learning-path">{secondaryText}</Link>
        </div>
      </div>
    </div>
  </section>;
}

export default CallToActionBanner;
