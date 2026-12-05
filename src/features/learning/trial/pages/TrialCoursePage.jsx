import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/context/AuthContext';
import { BilingualText } from '@/shared/components/common/BilingualText';
import './trial-course.css';

const activities = [
  {
    title: ['Chào hỏi cơ bản', 'Basic greetings'],
    phrases: [['Xin chào!', 'Hello!'], ['Chào bạn!', 'Hi there!'], ['Tạm biệt!', 'Goodbye!']],
    prompt: ['Bạn nói gì khi mới gặp ai đó?', 'What do you say when you first meet someone?'],
    options: ['Tạm biệt!', 'Xin chào!', 'Cảm ơn!'],
    correct: 1,
  },
  {
    title: ['Giới thiệu bản thân', 'Introduce yourself'],
    phrases: [['Tôi tên là An.', 'My name is An.'], ['Tôi đến từ Canada.', 'I’m from Canada.'], ['Rất vui được gặp bạn.', 'Nice to meet you.']],
    prompt: ['Bạn tên là An. Bạn giới thiệu tên mình thế nào?', 'Your name is An. How do you introduce yourself?'],
    options: ['Tôi tên là An.', 'Bạn tên là gì?', 'Tôi đến từ Canada.'],
    correct: 0,
  },
  {
    title: ['Gọi món bằng số đếm', 'Use numbers to order drinks'],
    phrases: [
      ['Một, hai, ba.', 'One, two, three.'],
      ['Cho tôi một ly cà phê.', 'One coffee, please.'],
      ['Cho tôi hai ly trà đá.', 'Two iced teas, please.'],
    ],
    prompt: ['Bạn muốn gọi hai ly trà đá. Bạn nói gì?', 'You want to order two iced teas. What do you say?'],
    options: ['Cho tôi một ly trà đá.', 'Cho tôi hai ly cà phê.', 'Cho tôi hai ly trà đá.'],
    correct: 2,
  },
];

const action = 'button primary inline-flex items-center gap-2';

export function TrialCoursePage() {
  const { isAuthenticated } = useAuth();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const heading = useRef(null);
  const activity = activities[step];
  const result = step > activities.length;
  const quiz = step === activities.length;
  const score = activities.filter(({ correct }, index) => answers[index] === correct).length;

  useEffect(() => {
    if (step > 0) heading.current?.focus();
  }, [step]);

  return (
    <section className="guest-home trial-course-page" aria-labelledby="trial-title">
      <header className="space-y-2">
        <h1 className="text-3xl font-extrabold text-stone-900" id="trial-title">
          <BilingualText vi="Tiếng Việt nhập môn – Học thử miễn phí" en="Intro to Vietnamese – Free Trial Course" />
        </h1>
        <p className="text-stone-600">
          <BilingualText vi="Ba hoạt động ngắn và một bài kiểm tra. Bạn có thể bắt đầu ngay." en="Three short activities and a quick quiz. Start right away." />
        </p>
      </header>

      <div className="card trial-course-card space-y-5 rounded-2xl border border-stone-200 bg-white p-5 sm:p-7">
        {activity && (
          <>
            <p className="text-sm font-semibold text-stone-600">
              <BilingualText vi={`Hoạt động ${step + 1}/${activities.length}`} en={`Activity ${step + 1}/${activities.length}`} />
            </p>
            <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold"><BilingualText vi={activity.title[0]} en={activity.title[1]} /></h2>
            <ul className="space-y-2">
              {activity.phrases.map(([vi, en]) => (
                <li key={vi} className="rounded-xl bg-orange-50 p-3">
                  <strong lang="vi" className="block text-stone-900">{vi}</strong>
                  <span lang="en" className="text-sm text-stone-600">{en}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={action} onClick={() => setStep(step + 1)}>
                <BilingualText vi={step + 1 === activities.length ? 'Làm bài kiểm tra ngắn' : 'Hoạt động tiếp theo'} en={step + 1 === activities.length ? 'Take the quick quiz' : 'Next activity'} />
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              {step > 0 && <button type="button" className="button secondary" onClick={() => setStep(step - 1)}>
                <BilingualText vi="Quay lại" en="Back" />
              </button>}
            </div>
          </>
        )}

        {quiz && (
          <form className="space-y-5" onSubmit={event => { event.preventDefault(); setStep(step + 1); }}>
            <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold"><BilingualText vi="Bài kiểm tra ngắn" en="Quick quiz" /></h2>
            {activities.map(({ prompt, options }, index) => (
              <fieldset key={prompt[0]} className="space-y-2">
                <legend className="mb-2 font-semibold">{index + 1}. <BilingualText vi={prompt[0]} en={prompt[1]} /></legend>
                {options.map((text, option) => (
                  <label key={text} className="flex cursor-pointer items-center gap-3 rounded-xl border border-stone-200 p-3 has-[:checked]:border-orange-500">
                    <input type="radio" name={`trial-${index}`} required checked={answers[index] === option}
                      onChange={() => setAnswers(previous => ({ ...previous, [index]: option }))} />
                    <strong lang="vi">{text}</strong>
                  </label>
                ))}
              </fieldset>
            ))}
            <div className="flex flex-wrap gap-3">
              <button type="submit" className={action}><BilingualText vi="Xem kết quả" en="See results" /></button>
              <button type="button" className="button secondary" onClick={() => setStep(step - 1)}><BilingualText vi="Ôn lại hoạt động" en="Review activities" /></button>
            </div>
          </form>
        )}

        {result && (
          <>
            <div className="space-y-2">
              <CheckCircle2 className="text-emerald-700" aria-hidden="true" />
              <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold"><BilingualText vi="Bạn đã hoàn thành khóa học thử!" en="You finished the trial course!" /></h2>
              <p><BilingualText vi={`Bạn trả lời đúng ${score}/${activities.length} câu.`} en={`You got ${score} of ${activities.length} correct.`} /></p>
            </div>
            {score < activities.length && (
              <ul className="space-y-2 rounded-xl bg-orange-50 p-4">
                {activities.map(({ title, correct, options }, index) => answers[index] !== correct && (
                  <li key={title[0]}><BilingualText vi={title[0]} en={title[1]} /> · <strong lang="vi">{options[correct]}</strong></li>
                ))}
              </ul>
            )}
            {!isAuthenticated && <p><BilingualText vi="Tạo tài khoản để lưu kết quả và nhận lộ trình phù hợp." en="Create an account to save your results and get a personalized learning path." /></p>}
            <div className="flex flex-wrap gap-3">
              {isAuthenticated ? (
                <Link className={action} to={ROUTES.LEARNING_PATH}><BilingualText vi="Mở lộ trình học" en="Open my learning path" /></Link>
              ) : (
                <Link className={action} to={ROUTES.REGISTER} state={{ from: ROUTES.LEARNING_PATH, trialAnswers: activities.map((_, index) => answers[index]) }}>
                  <BilingualText vi="Tạo tài khoản" en="Create account" />
                </Link>
              )}
              <button type="button" className="button secondary" onClick={() => { setAnswers({}); setStep(0); }}>
                <BilingualText vi="Học thử lại" en="Try again" />
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
