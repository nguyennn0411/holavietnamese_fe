/**
 * Nội dung lý thuyết của bài học.
 */
import { BilingualText } from '@/shared/components/common/BilingualText';
import { MediaPlayer } from '@/features/learning/shared/components/MediaPlayer';
import { formatDurationPair, getLocalizedPair } from '@/features/learning/lesson/utils/lessonLocalization';
import { BookOpen, Clock, Target } from 'lucide-react';

export function LessonContent({ lesson }) {
  const durationPair = formatDurationPair(lesson.estimatedDuration || lesson.estimatedMinutes || 15);
  const titlePair = getLocalizedPair(lesson, 'title');
  const descriptionPair = getLocalizedPair(lesson, 'description');
  const objectivePair = getLocalizedPair(lesson, 'objective');

  return (
    <article className="lesson-content lc-content-stack bg-white rounded-2xl border border-[#E8E5DF] p-5 sm:p-8 shadow-xs space-y-5">
      {/* Header Info */}
      <header className="space-y-3 border-b border-[#E8E5DF]/80 pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#FFF2D6] text-[#EA580C] font-semibold text-xs border border-[#FFE0B5]">
            <BookOpen size={13} aria-hidden="true" />
            <BilingualText
              vi={`Bài học ${lesson.lessonOrder || 1}`}
              en={`Lesson ${lesson.lessonOrder || 1}`}
            />
          </span>

          {durationPair && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#F5F2EC] text-[#475569] font-medium text-xs border border-[#E8E5DF]">
              <Clock size={13} className="text-[#FF7A00]" aria-hidden="true" />
              <BilingualText vi={durationPair.vi} en={durationPair.en} />
            </span>
          )}

          {lesson.cefrLevel && (
            <span className="px-2.5 py-0.5 rounded-lg bg-[#FF7A00] text-white font-semibold text-xs">
              {lesson.cefrLevel}
            </span>
          )}
        </div>

        <h1 className="text-xl sm:text-2xl font-bold text-[#253044] tracking-tight leading-snug m-0">
          <BilingualText vi={titlePair.vi} en={titlePair.en} />
        </h1>

        {(descriptionPair.vi || descriptionPair.en) && (
          <p className="lead text-sm sm:text-[15px] text-[#64748B] leading-relaxed m-0">
            <BilingualText vi={descriptionPair.vi} en={descriptionPair.en} />
          </p>
        )}

        {(objectivePair.vi || objectivePair.en) && (
          <div className="p-3.5 rounded-xl bg-[#FFF7E8] border border-[#FFE0B5] flex items-start gap-2.5 text-sm text-[#253044]">
            <Target size={16} className="text-[#FF7A00] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <strong className="text-[#EA580C] block text-xs font-semibold">
                <BilingualText vi="Mục tiêu bài học" en="Lesson objective" />
              </strong>
              <span className="leading-relaxed">
                <BilingualText vi={objectivePair.vi} en={objectivePair.en} />
              </span>
            </div>
          </div>
        )}
      </header>

      {/* Media Player Embed */}
      {(lesson.videoUrl || lesson.audioUrl) && (
        <MediaPlayer videoUrl={lesson.videoUrl} audioUrl={lesson.audioUrl} />
      )}

      {/* Text Content */}
      {lesson.content && (
        <div className="lc-reading-panel">
          <div className="lc-reading-text vn-diacritic-safe">
            {lesson.content}
          </div>
        </div>
      )}
    </article>
  );
}

export default LessonContent;
