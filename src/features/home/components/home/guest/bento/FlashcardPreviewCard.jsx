import { Link } from 'react-router-dom';
import { Layers3, Volume2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ROUTES } from '@/constants/routes';

export function FlashcardPreviewCard() {
  const { t } = useTranslation('home');

  return (
    <article className="guest-bento-card guest-bento-card--flashcards">
      <div className="guest-bento-card__icon" aria-hidden="true"><Layers3 size={22} /></div>
      <p className="guest-bento-card__eyebrow">{t('features.flashcards.eyebrow')}</p>
      <h3>{t('features.flashcards.title')}</h3>
      <p>{t('features.flashcards.description')}</p>
      <div className="guest-flashcard-preview" aria-hidden="true">
        <span>cà phê sữa đá</span>
        <small><Volume2 size={15} /> Vietnamese iced coffee</small>
      </div>
      <Link to={ROUTES.TRIAL}>{t('features.flashcards.action')}</Link>
    </article>
  );
}

export default FlashcardPreviewCard;
