/**
 * Lưới các thẻ giới thiệu tính năng trên trang chủ khách.
 */
import { TonePitchCard } from '@/features/home/components/home/guest/bento/TonePitchCard';
import { AiTutorPreviewCard } from '@/features/home/components/home/guest/bento/AiTutorPreviewCard';
import { FlashcardPreviewCard } from '@/features/home/components/home/guest/bento/FlashcardPreviewCard';
import { SpotlightCard } from '@/shared/components/common/animate/SpotlightCard';
import { useTranslation } from 'react-i18next';

/**
 * Guest preview of features that are actually available in the demo.
 */
export function BentoGridSection() {
  const { t } = useTranslation('home');
  return (
    <section className="bento-showcase space-y-8">
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <div className="inline-flex items-center px-3.5 py-1 rounded-full bg-[#FFF0DC] border border-[#E7B59D] text-[#EA580C] text-xs font-bold uppercase tracking-wider">
          <span>{t('features.eyebrow')}</span>
        </div>
        <h2 className="text-3xl sm:text-4xl font-black text-[#253044] tracking-tight">
          {t('features.title')}
        </h2>
        <p className="text-sm text-[#64748B] leading-relaxed">
          {t('features.description')}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pt-2">
        <SpotlightCard className="h-full rounded-2xl overflow-hidden" maxTilt={0}>
          <TonePitchCard />
        </SpotlightCard>
        <SpotlightCard className="h-full rounded-2xl overflow-hidden" maxTilt={0}>
          <AiTutorPreviewCard />
        </SpotlightCard>
        <SpotlightCard className="h-full rounded-2xl overflow-hidden" maxTilt={0}>
          <FlashcardPreviewCard />
        </SpotlightCard>
      </div>
    </section>
  );
}

export default BentoGridSection;
