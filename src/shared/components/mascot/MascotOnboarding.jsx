/**
 * Hướng dẫn nhanh do linh vật dẫn dắt (bong bóng gợi ý trên trang chủ học viên).
 */
import { useState } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BuffaloMascot } from '@/shared/components/mascot/BuffaloMascot';
import { startAppTour } from '@/shared/components/learner/AppTour';

/**
 * "Replay Nghé guide" widget on the Learn page. It replays the guided tour of the header and
 * sidebar (AppTour) that runs once after onboarding, for learners who skipped or closed it.
 */
export function MascotOnboarding() {
  const { t } = useTranslation('learner');
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  return (
    <aside
      role="complementary"
      aria-label={t('mascot.guide.replay', 'Xem lại hướng dẫn của Nghé')}
      className="nghe-guide-replay-container group !bg-[#FFFDF9] !border-[#F0DFCF] !rounded-[22px] !shadow-[0_8px_24px_-4px_rgba(69,31,20,0.12),0_2px_6px_rgba(69,31,20,0.04)] hover:!border-[#F97316]/60 hover:!shadow-[0_12px_28px_-4px_rgba(69,31,20,0.18)] transition-all duration-200"
      style={{
        position: 'fixed',
        zIndex: 75,
        right: 'clamp(16px, 3vw, 32px)',
        bottom: 'calc(clamp(16px, 3vw, 32px) + 52px + 12px)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        padding: '5px 12px 5px 8px',
        backgroundColor: '#FFFDF9',
        border: '1px solid #F0DFCF',
        borderRadius: '22px',
      }}
    >
      {/* Clickable Area */}
      <button
        type="button"
        onClick={(event) => {
            // Let go of focus: the tour is driven with the keyboard, which would otherwise draw a
            // focus ring around this button behind the tour.
            event.currentTarget.blur();
            startAppTour();
          }}
        title={t('mascot.guide.replay', 'Xem lại hướng dẫn của Nghé')}
        className="nghe-guide-replay !bg-transparent !border-0 !p-0 !min-h-0 !shadow-none flex items-center gap-2 cursor-pointer text-left focus:outline-none"
        style={{
          backgroundColor: 'transparent',
          border: 'none',
          padding: 0,
          minHeight: 'unset',
          boxShadow: 'none',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        {/* Mascot Nghé - Full body, unclipped */}
        <div className="flex items-center justify-center shrink-0">
          <BuffaloMascot variant="welcome" size="tiny" animated />
        </div>

        {/* Label */}
        <span
          className="text-[13px] font-bold text-[#253044] tracking-tight group-hover:text-[#EA580C] transition-colors whitespace-nowrap"
          style={{ color: '#253044', fontSize: '13px', fontWeight: 700 }}
        >
          {t('mascot.guide.replay', 'Xem lại hướng dẫn của Nghé')}
        </span>
      </button>

      {/* Dismiss button (X) */}
      <button className="nghe-guide-replay__dismiss ml-0.5 hola-close-btn hola-close-btn--sm"
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setDismissed(true);
        }}
        aria-label={t('mascot.guide.skip', 'Đóng')}
        title={t('mascot.guide.skip', 'Đóng')}
      >
        <X size={13} strokeWidth={2.4} />
      </button>
    </aside>
  );
}
