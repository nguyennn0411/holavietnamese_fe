import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GuestRoadmapMilestones } from './GuestRoadmapMilestones';

const LEVELS = ['A1', 'A2', 'B1', 'B2'];

export function GamifiedRoadmapTeaser() {
  const { t } = useTranslation('home');

  return (
    <section
      id="learning-path"
      className="guest-home__section guest-home__roadmap"
      tabIndex={-1}
      aria-labelledby="guest-roadmap-title"
    >
      <div className="guest-home__container">
        <h2 id="guest-roadmap-title">{t('guestLanding.roadmapTitle')}</h2>
        <p className="guest-home__section-lead">{t('guestLanding.roadmapLead')}</p>
        <ol className="guest-home__levels">
          {LEVELS.map((level) => (
            <li key={level}>
              <span>{level}</span>
              <h3>{t('guestLanding.levels.' + level + '.title')}</h3>
              <p>{t('guestLanding.levels.' + level + '.description')}</p>
            </li>
          ))}
        </ol>
        <Link className="guest-home__text-link" to="/alphabet">{t('guestLanding.exploreAlphabet')}</Link>
        <details className="guest-home__disclosure">
          <summary>{t('guestLanding.exampleMilestones')}</summary>
          <GuestRoadmapMilestones />
        </details>
      </div>
    </section>
  );
}

export default GamifiedRoadmapTeaser;
