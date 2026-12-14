/**
 * Khu luyện nghe thanh điệu cho khách.
 */
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Volume2 } from 'lucide-react';
import { entriesForTile, usePronunciationPlayer } from '@/features/alphabet/pronunciation';
import { VIETNAMESE_TONES } from '@/features/home/components/home/data/vietnameseTones';
import { ToneCurveGraph } from '@/features/home/components/home/guest/bento/ToneCurveGraph';

const TONES = Object.values(VIETNAMESE_TONES);

export function GuestTonePractice() {
  const { t } = useTranslation('home', { keyPrefix: 'guestTonePractice' });
  const [toneIndex, setToneIndex] = useState(() => Math.floor(Math.random() * TONES.length));
  const [selectedTone, setSelectedTone] = useState(null);
  const { current, status, playQueue, stop } = usePronunciationPlayer();
  const playButton = useRef(null);
  const tone = TONES[toneIndex];
  const samples = entriesForTile({ id: 'tone-' + tone.audioSampleKey, reading: tone.symbol }, 'guest-tone');
  const currentSample = current?.key === samples[0].key;
  const hasPlayed = currentSample && status !== 'loading' && status !== 'error';
  const answered = selectedTone !== null;
  const correct = selectedTone === tone.id;

  function next() {
    stop();
    setSelectedTone(null);
    setToneIndex((previous) => (previous + 1 + Math.floor(Math.random() * (TONES.length - 1))) % TONES.length);
    playButton.current?.focus();
  }

  return (
    <section className="guest-home__section guest-tone" aria-labelledby="guest-tone-title">
      <div className="guest-home__container guest-tone__layout">
        <div>
          <h2 id="guest-tone-title">{t('title')}</h2>
          <p className="guest-home__section-lead">{t('instructions')}</p>
        </div>
        <div className="guest-tone__card">
          <button
            ref={playButton}
            type="button"
            className="guest-home__button guest-home__button--primary guest-tone__listen"
            onClick={() => playQueue(samples)}
          >
            <Volume2 size={18} aria-hidden="true" />
            {t(hasPlayed ? 'listenAgain' : 'listen')}
          </button>

          <div className="guest-tone__options" role="group" aria-label={t('choices')}>
            {TONES.map(({ id }) => (
              <button
                key={id}
                type="button"
                className="guest-home__button guest-home__button--outline guest-tone__option"
                data-result={answered && id === tone.id ? 'correct' : answered && id === selectedTone ? 'incorrect' : undefined}
                disabled={!hasPlayed && !answered}
                aria-disabled={answered || undefined}
                tabIndex={answered && id !== selectedTone ? -1 : undefined}
                onClick={() => { if (!answered) setSelectedTone(id); }}
              >
                {t('names.' + id)}
              </button>
            ))}
          </div>

          <div className="guest-tone__feedback" role="status">
            {currentSample && status === 'error' && <p>{t('audioError')}</p>}
            {answered && <p>{t(correct ? 'correct' : 'incorrect', { sample: tone.symbol, tone: t('names.' + tone.id) })}</p>}
          </div>

          {answered && (
            <div className="guest-tone__result">
              <ToneCurveGraph tone={tone} compact interactive={false} />
              <button type="button" className="guest-home__button guest-home__button--outline" onClick={next}>
                {t('next')}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
