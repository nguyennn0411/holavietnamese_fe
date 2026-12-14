/**
 * Bài học mini tương tác trên banner (ghép câu theo tình huống).
 */
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Coffee, MapPin, MessageCircle, RotateCcw, ShoppingBag, Volume2 } from 'lucide-react';
import { BuffaloMascot } from '@/shared/components/mascot';
import { HolaSelect } from '@/shared/components/common/HolaSelect';

// Icon và nội dung các tình huống.
const SCENARIO_ICONS = {
  coffee: Coffee,
  prices: ShoppingBag,
  directions: MapPin,
  greetings: MessageCircle,
};
import { audioFeedback } from '@/utils/audioFeedback';
import { speakVietnamese } from '@/utils/speech';

const SCENARIOS = {
  coffee: [
    {
      prompt: 'coffee',
      words: ['cà phê sữa đá', 'Cho', 'bát phở', 'tôi', 'một ly'],
      answer: [1, 3, 4, 0],
    },
    {
      prompt: 'thanks',
      words: ['rất nhiều', 'Xin chào', 'Cảm ơn', 'bạn'],
      answer: [2, 3, 0],
    },
  ],
  prices: [
    {
      prompt: 'price',
      words: ['bao nhiêu', 'Cái này', 'ở đâu', 'tiền'],
      answer: [1, 0, 3],
    },
    {
      prompt: 'discount',
      words: ['giảm giá', 'không', 'Có thể', 'bao nhiêu'],
      answer: [2, 0, 1],
    },
  ],
  directions: [
    {
      prompt: 'restroom',
      words: ['ở đâu', 'bao nhiêu', 'Nhà vệ sinh'],
      answer: [2, 0],
    },
    {
      prompt: 'turnLeft',
      words: ['rẽ trái', 'Đi thẳng', 'rẽ phải', 'rồi'],
      answer: [1, 3, 0],
    },
  ],
  greetings: [
    {
      prompt: 'introduce',
      words: ['là Alex', 'tôi tên', 'Cảm ơn', 'Xin chào,'],
      answer: [3, 1, 0],
    },
    {
      prompt: 'meet',
      words: ['bạn', 'Cảm ơn', 'Rất vui', 'được gặp'],
      answer: [2, 3, 0],
    },
  ],
};

export const MINI_LESSON_SCENARIO_COUNT = Object.keys(SCENARIOS).length;

// Widget chính.
export function HeroInteractiveWidget({ scenario, onScenarioChange }) {
  const { t } = useTranslation('home');
  const isCoffee = scenario === 'coffee';

  return (
    <section id="mini-lesson" className="guest-trial" tabIndex={-1} aria-labelledby="mini-lesson-title">
      <header className="guest-trial__header">
        {isCoffee && (
          <img
            className="guest-trial__photo"
            src="/design/hero/ca-phe-sua-da.webp"
            alt={t('guestLanding.lessonPhotoAlt')}
            width={960}
            height={636}
            fetchPriority="high"
          />
        )}
        <div className="guest-trial__context">
          <h2 id="mini-lesson-title">{t('guestLanding.trialHeading')}</h2>
          <div className="guest-trial__scenario">
            <HolaSelect
              value={scenario}
              onChange={onScenarioChange}
              ariaLabel={t('guestLanding.changeScenario')}
              minWidth="min(100%, 250px)"
              dropdownClassName="guest-trial__dropdown"
              options={Object.keys(SCENARIOS).map((id) => ({
                value: id,
                label: t('guestLanding.scenarios.' + id),
                icon: SCENARIO_ICONS[id],
              }))}
            />
          </div>
        </div>
      </header>
      <GuestSentenceExercise key={scenario} scenario={scenario} />
      {isCoffee && (
        <p className="guest-trial__credit">
          {t('guestLanding.photoCredit')}{' '}
          <a href="https://commons.wikimedia.org/wiki/File:Vietnamese_coffee_with_milk_and_ice.jpg" target="_blank" rel="noreferrer">ePi.Longo</a>
          {' · '}
          <a href="https://creativecommons.org/licenses/by-sa/2.0/" target="_blank" rel="noreferrer">CC BY-SA 2.0</a>
        </p>
      )}
    </section>
  );
}

// Bài ghép câu.
function GuestSentenceExercise({ scenario }) {
  const { t } = useTranslation('home');
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [selected, setSelected] = useState([]);
  const [result, setResult] = useState(null);
  const promptRef = useRef(null);
  const wordButtons = useRef([]);
  const completionRef = useRef(null);
  const exercises = SCENARIOS[scenario];
  const { prompt, words, answer } = exercises[exerciseIndex];
  const phrase = answer.map((index) => words[index]).join(' ');
  const correct = result === 'correct';
  const lastExercise = exerciseIndex === exercises.length - 1;

  function selectWord(index) {
    if (selected.includes(index)) return;
    audioFeedback.playTap();
    setSelected((previous) => [...previous, index]);
    setResult(null);
  }

  function removeWord(index) {
    audioFeedback.playTap();
    setSelected((previous) => previous.filter((selectedIndex) => selectedIndex !== index));
    setResult(null);
    window.requestAnimationFrame(() => wordButtons.current[index]?.focus({ preventScroll: true }));
  }

  function resetAnswer() {
    setSelected([]);
    setResult(null);
  }

  function checkAnswer() {
    if (selected.length === answer.length && selected.every((index, position) => index === answer[position])) {
      setResult('correct');
      audioFeedback.playSuccessChime();
      speakVietnamese(phrase, 1);
      if (lastExercise) window.requestAnimationFrame(() => completionRef.current?.focus({ preventScroll: true }));
      return;
    }

    setResult('incorrect');
    audioFeedback.playErrorSound();
  }

  function nextExercise() {
    setExerciseIndex((previous) => previous + 1);
    resetAnswer();
    window.requestAnimationFrame(() => promptRef.current?.focus());
  }

  return (
    <div className="guest-trial__exercise">
      <div className="guest-trial__prompt">
        <div>
          <h3 ref={promptRef} tabIndex={-1}>{t('guestLanding.trialPrompt')}</h3>
          <p>{t('guestLanding.prompts.' + prompt)}</p>
        </div>
        <span className="guest-trial__progress">
          {t('guestLanding.trialProgress', { step: exerciseIndex + 1, total: exercises.length })}
        </span>
      </div>
      <div className="guest-trial__audio">
        <button type="button" className="secondary" onClick={() => speakVietnamese(phrase, 1)}>
          <Volume2 size={16} aria-hidden="true" />
          {t(correct ? 'guestLanding.listenAgain' : 'guestLanding.listenSample')}
        </button>
        <button type="button" className="secondary" onClick={() => speakVietnamese(phrase, 0.6)} title={t('widget.slowAudio')} aria-label={t('widget.slowAudio')}>
          <Volume2 size={16} aria-hidden="true" /> 0.6×
        </button>
      </div>

      <div className="guest-trial__answer" role="group" aria-label={t('guestLanding.yourAnswer')}>
        {correct && <p lang="vi">{phrase}</p>}
        {!correct && selected.length === 0 && <span>{t('widget.empty')}</span>}
        {!correct && selected.map((index) => (
          <button
            key={index}
            type="button"
            className="secondary guest-trial__tile guest-trial__tile--selected"
            onClick={() => removeWord(index)}
            aria-label={t('guestLanding.removeWord', { word: words[index] })}
          >
            <span lang="vi">{words[index]}</span> <span aria-hidden="true">×</span>
          </button>
        ))}
      </div>

      {!correct && (
        <div className="guest-trial__tiles" role="group" aria-label={t('guestLanding.wordBank')}>
          {words.map((word, index) => (
            <button
              key={index}
              ref={(button) => { wordButtons.current[index] = button; }}
              type="button"
              lang="vi"
              className="secondary guest-trial__tile"
              aria-disabled={selected.includes(index)}
              onClick={() => selectWord(index)}
            >
              {word}
            </button>
          ))}
        </div>
      )}

      <div className="guest-trial__feedback" role="status">
        {correct && <p className="guest-trial__success"><BuffaloMascot variant="happy" size="small" animated={false} accessibilityLabel={t('mascot.alt')} /> {t(lastExercise ? 'guestLanding.trialComplete' : 'guestLanding.correct')}</p>}
        {result === 'incorrect' && <p className="guest-trial__retry">{t('guestLanding.tryAgain')}</p>}
      </div>

      <div className="guest-trial__actions">
        {correct && lastExercise ? (
          <Link
            ref={completionRef}
            className="guest-home__button guest-home__button--primary"
            to="/register"
            state={{ from: '/onboarding/reason' }}
          >
            {t('guestLanding.createAccount')}
          </Link>
        ) : (
          <button
            type="button"
            className="guest-home__button guest-home__button--primary"
            disabled={selected.length === 0}
            onClick={correct ? nextExercise : checkAnswer}
          >
            {t(correct ? 'guestLanding.nextSentence' : 'widget.check')}
          </button>
        )}
        <button type="button" className="secondary guest-trial__reset" disabled={selected.length === 0} onClick={resetAnswer} aria-label={t('widget.reset')} title={t('widget.reset')}>
          <RotateCcw size={18} aria-hidden="true" />
        </button>
      </div>
      {correct && lastExercise && <p className="guest-trial__account-note">{t('guestLanding.trialAccountNote')}</p>}
    </div>
  );
}

export default HeroInteractiveWidget;
