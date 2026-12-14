/**
 * Thẻ giới thiệu flashcard (trang chủ khách).
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers3, RotateCcw, Volume2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BilingualText } from '@/shared/components/common/BilingualText';
import { speakVietnamese } from '@/utils/speech';
import { ROUTES } from '@/constants/routes';

const SAMPLE_CARDS = [
  { word: 'cà phê sữa đá', pronunciation: 'kah feh suh-ah dah', meaning: 'Vietnamese iced milk coffee', example: 'Cho tôi một ly cà phê sữa đá.' },
  { word: 'cảm ơn', pronunciation: 'kahm uhn', meaning: 'thank you', example: 'Cảm ơn bạn rất nhiều!' },
  { word: 'bao nhiêu tiền?', pronunciation: 'bow nyew tee-en', meaning: 'how much is it?', example: 'Cái áo này bao nhiêu tiền?' },
];

/**
 * Bento 3: vocabulary flashcard preview. Same card frame as the AI Tutor preview so the grid stays even.
 */
export function FlashcardPreviewCard() {
  const { t } = useTranslation('home');
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = SAMPLE_CARDS[index];

  const nextCard = () => {
    setFlipped(false);
    setIndex((current) => (current + 1) % SAMPLE_CARDS.length);
  };

  return (
    <article className="w-full h-full bg-gradient-to-br from-[#FFFFFF] via-[#FFFCF7] to-[#FFF7E8] text-[#253044] border border-[#E8E5DF] rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col justify-between gap-6 text-left">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF0DC] text-[#F97316] border border-[#F97316]/30 text-xs font-bold uppercase tracking-wider">
            <Layers3 size={13} aria-hidden="true" />
            {t('features.flashcards.eyebrow')}
          </span>
          <span className="text-[11px] text-[#F97316] font-bold">
            {index + 1}/{SAMPLE_CARDS.length}
          </span>
        </div>
        <h3 className="text-xl sm:text-2xl font-black text-[#253044]">{t('features.flashcards.title')}</h3>
        <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">{t('features.flashcards.description')}</p>
      </div>

      <button
        type="button"
        onClick={() => setFlipped((value) => !value)}
        className="secondary !min-h-0 w-full rounded-2xl border border-[#E8E5DF] bg-white p-5 text-left shadow-xs transition-colors hover:!bg-[#FFFCF7] cursor-pointer"
        aria-label={flipped ? card.meaning : card.word}
      >
        {flipped ? (
          <span className="block space-y-1.5">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              <BilingualText vi="Nghĩa" en="Meaning" />
            </span>
            <span className="block text-lg font-black text-[#253044]">{card.meaning}</span>
            <span className="block text-xs italic text-[#64748B]">{card.example}</span>
          </span>
        ) : (
          <span className="block space-y-1.5">
            <span className="block text-2xl font-black text-[#F97316]">{card.word}</span>
            <span className="block text-xs text-[#64748B]">/{card.pronunciation}/</span>
            <span className="block text-[11px] font-semibold text-[#94A3B8]">
              <BilingualText vi="Bấm để lật thẻ" en="Tap to flip" />
            </span>
          </span>
        )}
      </button>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => speakVietnamese(card.word)}
          className="secondary !min-h-0 inline-flex items-center gap-1.5 rounded-xl border border-[#E8E5DF] bg-white px-3 py-2 text-xs font-bold text-[#253044] cursor-pointer"
        >
          <Volume2 size={14} className="text-[#F97316]" />
          <BilingualText vi="Nghe phát âm" en="Listen" />
        </button>
        <button
          type="button"
          onClick={nextCard}
          className="secondary !min-h-0 inline-flex items-center gap-1.5 rounded-xl border border-[#E8E5DF] bg-white px-3 py-2 text-xs font-bold text-[#253044] cursor-pointer"
        >
          <RotateCcw size={14} className="text-[#F97316]" />
          <BilingualText vi="Thẻ tiếp theo" en="Next card" />
        </button>
      </div>

      <Link
        to={ROUTES.TRIAL}
        className="w-full py-3 px-4 rounded-xl bg-[#F97316] hover:bg-[#C2410C] text-white font-black text-xs text-center shadow-[0_4px_0_#C2410C] active:translate-y-1 active:shadow-none transition-all flex items-center justify-center gap-2 no-underline"
      >
        <span>{t('features.flashcards.action')}</span>
        <ArrowRight size={14} />
      </Link>
    </article>
  );
}

export default FlashcardPreviewCard;
