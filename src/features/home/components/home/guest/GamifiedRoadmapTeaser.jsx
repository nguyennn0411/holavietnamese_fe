/**
 * Giới thiệu lộ trình học theo cấp độ (A1 → C2).
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Award, Briefcase, GraduationCap, Landmark, ShoppingBag, Sprout } from 'lucide-react';
import { ROUTES } from '@/constants/routes';

const ROADMAP_LEVELS = [
  { code: 'A1', icon: Sprout },
  { code: 'A2', icon: ShoppingBag },
  { code: 'B1', icon: Briefcase },
  { code: 'B2', icon: Landmark },
  { code: 'C1', icon: GraduationCap },
  { code: 'C2', icon: Award },
];

export function GamifiedRoadmapTeaser() {
  const { t } = useTranslation('home');
  const [selectedLevel, setSelectedLevel] = useState('A1');
  const isTrialLevel = selectedLevel === 'A1';

  return (
    <section
      id="learning-path"
      className="guest-home__section guest-home__roadmap"
      tabIndex={-1}
      aria-labelledby="guest-roadmap-title"
    >
      <div className="guest-home__container">
        <p className="guest-home__eyebrow">{t('guestLanding.roadmapEyebrow')}</p>
        <h2 id="guest-roadmap-title">{t('guestLanding.roadmapTitle')}</h2>
        <p className="guest-home__section-lead">{t('guestLanding.roadmapLead')}</p>

        <ol className="guest-home__levels" aria-label={t('guestLanding.roadmapLevelsLabel')}>
          {ROADMAP_LEVELS.map(({ code, icon: Icon }) => {
            const isActive = selectedLevel === code;
            return (
              <li key={code} className={isActive ? 'is-active' : undefined}>
                <button
                  type="button"
                  className={`secondary guest-home__level-card${isActive ? ' is-active' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => setSelectedLevel(code)}
                >
                  <div className="guest-home__level-head">
                    <span className="guest-home__level-badge">{code}</span>
                    <span className="guest-home__level-icon" aria-hidden="true">
                      <Icon size={17} />
                    </span>
                  </div>
                  <h3>{t(`guestLanding.levels.${code}.title`)}</h3>
                  <p>{t(`guestLanding.levels.${code}.description`)}</p>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="guest-home__roadmap-detail" role="region" aria-live="polite">
          <span>
            <strong>
              {selectedLevel} · {t('guestLanding.roadmapDetailPrefix')}
            </strong>{' '}
            {t(`guestLanding.levelDetails.${selectedLevel}`)}
          </span>
          {isTrialLevel ? (
            <Link to={ROUTES.TRIAL}>{t('guestLanding.tryA1')}</Link>
          ) : (
            <Link to={ROUTES.LEARNING_PATH}>
              {t('guestLanding.exploreLevelPath', { level: selectedLevel })}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

export default GamifiedRoadmapTeaser;
