/**
 * Danh sách khóa học liên quan tới điểm đến.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock, Layers, RotateCcw } from 'lucide-react';
import axiosClient from '@/shared/api/axiosClient';
import { BilingualText } from '@/shared/components/common/BilingualText';
import { CourseThumbnail } from '@/features/learning/course/components/CourseInfo';

// Màu nhãn theo cấp độ.
const LEVEL_BADGE_STYLES = {
  A1: 'bg-emerald-600/95 text-white border-emerald-400/50',
  A2: 'bg-teal-600/95 text-white border-teal-400/50',
  B1: 'bg-amber-600/95 text-white border-amber-400/50',
  B2: 'bg-purple-600/95 text-white border-purple-400/50',
  C1: 'bg-[#EA580C]/95 text-white border-orange-300/50',
  C2: 'bg-rose-600/95 text-white border-rose-400/50',
};

/**
 * Hien thi danh sach khoa hoc lien quan o cap Course (khong trung lap theo courseId)
 * cho trang chi tiet Tu vung, Van hoa Viet Nam va Kham pha Viet Nam.
 */
export function RelatedCourses({ type, id, compact = false, horizontal = false, title = null }) {
  const [rawCourses, setRawCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    if (!type || id == null || id === '') {
      setRawCourses([]);
      setLoading(false);
      setFailed(false);
      return undefined;
    }

    const controller = new AbortController();
    setRawCourses([]);
    setLoading(true);
    setFailed(false);

    axiosClient
      .get(`/api/learning-context/${type}/${encodeURIComponent(String(id))}/courses`, {
        signal: controller.signal,
      })
      .then((response) => {
        if (controller.signal.aborted) return;
        const rows = response?.result ?? response ?? [];
        setRawCourses(Array.isArray(rows) ? rows : []);
        setLoading(false);
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') {
          return;
        }
        setFailed(true);
        setLoading(false);
      });

    return () => controller.abort();
  }, [type, id, retryToken]);

  // Khu trung phong thu theo courseId de dam bao moi khoa hoc chi xuat hien 1 lan.
  const courses = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const item of rawCourses) {
      const key = item?.courseId ?? item?.id;
      if (key == null || seen.has(String(key))) continue;
      seen.add(String(key));
      list.push(item);
    }
    return list;
  }, [rawCourses]);

  if (compact) {
    if (loading) return <p aria-busy="true"><BilingualText vi="Đang tải khóa học liên quan…" en="Loading related courses…" /></p>;
    if (failed) return <button className="text-link" onClick={() => setRetryToken(value => value + 1)}><BilingualText vi="Thử tải lại khóa học liên quan" en="Retry related courses" /></button>;
    return courses.length ? <nav className="culture-course-links" aria-label="Related courses">{courses.map(course => <Link key={course.courseId ?? course.id} to={`/courses/${encodeURIComponent(course.courseId ?? course.id)}`}><BilingualText vi={course.titleVi || course.title || course.courseTitle} en={course.titleEn || course.title || course.courseTitle} /> →</Link>)}</nav> : null;
  }
  if (horizontal) {
    if (loading) return null;
    if (failed) {
      return (
        <section className="space-y-3">
          {title && <h2 className="destination-section-title">{title}</h2>}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border border-[#E8E5DF] bg-white">
            <p className="text-sm text-slate-600 m-0">
              <BilingualText vi="Không tải được khóa học liên quan." en="Related courses could not be loaded." />
            </p>
            <button
              type="button"
              className="secondary vocab-action-btn inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#E8E5DF] bg-white text-[#253044]"
              onClick={() => setRetryToken((prev) => prev + 1)}
            >
              <RotateCcw size={13} />
              <BilingualText vi="Thử lại" en="Retry" />
            </button>
          </div>
        </section>
      );
    }
    if (!courses.length) return null;

    return (
      <section className="space-y-3">
        {title && <h2 className="destination-section-title">{title}</h2>}
        <div className="grid gap-3.5 grid-cols-1 lg:grid-cols-2">
          {courses.map((item) => {
            const courseId = item.courseId ?? item.id;
            const level = (item.level || '').toUpperCase();
            const titleVi = item.titleVi || item.title;
            const titleEn = item.title || item.titleVi;
            const descVi = item.descriptionVi || item.description;
            const descEn = item.description || item.descriptionVi;
            const lessonCount = Number(item.lessonCount ?? 0);
            const estimatedDuration = Number(item.estimatedDuration ?? 0);

            return (
              <Link
                key={courseId}
                to={`/courses/${courseId}`}
                className="group flex flex-col sm:flex-row gap-3.5 p-3.5 rounded-2xl border border-[#E8E5DF] bg-white hover:border-[#FDBA74] hover:shadow-xs transition-all no-underline items-start sm:items-center"
              >
                <div className="relative w-full sm:w-36 h-36 sm:h-24 rounded-xl bg-slate-900 shrink-0 overflow-hidden">
                  <CourseThumbnail
                    course={{
                      id: courseId,
                      title: titleEn,
                      titleVi,
                      level,
                      thumbnailUrl: item.thumbnailUrl,
                    }}
                  />
                  {level && (
                    <span className="absolute top-2 left-2 z-10 px-1.5 py-0.5 text-[10px] font-bold rounded bg-[#EA580C]/95 text-white tracking-wider uppercase">
                      {level}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1 flex flex-col gap-1">
                  <h3 className="text-[15px] font-bold text-[#253044] group-hover:text-[#EA580C] transition-colors leading-snug m-0 line-clamp-1">
                    <BilingualText vi={titleVi} en={titleEn} />
                  </h3>
                  {(descVi || descEn) && (
                    <p className="text-xs text-[#64748B] leading-relaxed m-0 line-clamp-2">
                      <BilingualText vi={descVi} en={descEn} />
                    </p>
                  )}
                  <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#64748B]">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {lessonCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <BookOpen size={12} className="text-[#EA580C]" />
                          <span>{lessonCount}</span>
                          <BilingualText vi="bài" en="lessons" />
                        </span>
                      )}
                      {estimatedDuration > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Clock size={12} className="text-[#EA580C]" />
                          <span>{estimatedDuration}</span>
                          <BilingualText vi="phút" en="m" />
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#EA580C] group-hover:underline">
                      <BilingualText vi="Xem khóa học" en="View course" />
                      <ArrowRight size={13} />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    );
  }

  if (loading) {
    return (
      <section
        className="card bg-white rounded-3xl border border-[#E8E5DF] p-6 sm:p-8 shadow-xs space-y-4"
        aria-busy="true"
      >
        <div className="h-6 w-48 rounded-lg bg-slate-100 animate-pulse" />
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50/70 p-4 space-y-3 animate-pulse"
            >
              <div className="h-28 rounded-xl bg-slate-200/70" />
              <div className="h-4 w-3/4 rounded bg-slate-200/80" />
              <div className="h-3 w-full rounded bg-slate-200/60" />
              <div className="h-3 w-1/2 rounded bg-slate-200/60" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (failed) {
    return (
      <section className="card bg-white rounded-3xl border border-[#E8E5DF] p-6 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600 m-0">
          <BilingualText vi="Không tải được khóa học liên quan." en="Related courses could not be loaded." />
        </p>
        <button
          type="button"
          className="secondary inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg"
          onClick={() => setRetryToken((prev) => prev + 1)}
        >
          <RotateCcw size={13} />
          <BilingualText vi="Thử lại" en="Retry" />
        </button>
      </section>
    );
  }

  if (!courses.length) return null;

  return (
    <section className="card bg-white rounded-3xl border border-[#E8E5DF] p-6 sm:p-8 shadow-xs space-y-4 related-courses-section">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#EA580C] m-0 mb-1">
            <BilingualText vi="Học nội dung này trong khóa học" en="Learn this in a structured course" />
          </p>
          <h2 className="text-lg font-black text-[#253044] m-0">
            <BilingualText vi="Khóa học liên quan" en="Related courses" />
          </h2>
        </div>
        <span className="text-xs font-semibold text-slate-500">
          {courses.length}{' '}
          <BilingualText vi={courses.length === 1 ? 'khóa học' : 'khóa học'} en={courses.length === 1 ? 'course' : 'courses'} />
        </span>
      </div>

      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map((item) => {
          const courseId = item.courseId ?? item.id;
          const level = (item.level || '').toUpperCase();
          const levelClass = LEVEL_BADGE_STYLES[level] || 'bg-slate-800/90 text-white border-slate-500/40';
          const titleVi = item.titleVi || item.title;
          const titleEn = item.title || item.titleVi;
          const descVi = item.descriptionVi || item.description;
          const descEn = item.description || item.descriptionVi;
          const moduleCount = Number(item.moduleCount ?? 0);
          const lessonCount = Number(item.lessonCount ?? 0);
          const estimatedDuration = Number(item.estimatedDuration ?? 0);

          return (
            <Link
              key={courseId}
              to={`/courses/${courseId}`}
              className="group flex flex-col h-full rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden shadow-2xs hover:shadow-md hover:border-[#FDBA74] hover:-translate-y-0.5 transition-all duration-200 no-underline"
            >
              <div className="relative aspect-[16/9] bg-slate-900 shrink-0 overflow-hidden">
                <CourseThumbnail
                  course={{
                    id: courseId,
                    title: titleEn,
                    titleVi,
                    level,
                    thumbnailUrl: item.thumbnailUrl,
                  }}
                />
                {level && (
                  <span
                    className={`absolute top-2.5 left-2.5 z-10 px-2 py-0.5 text-[11px] font-bold rounded-md border backdrop-blur-sm tracking-wider uppercase ${levelClass}`}
                  >
                    {level}
                  </span>
                )}
                {item.code && (
                  <span className="absolute top-2.5 right-2.5 z-10 px-2 py-0.5 text-[10.5px] font-mono font-semibold rounded-md bg-white/95 text-slate-700 border border-slate-200/80 shadow-2xs backdrop-blur-sm">
                    {item.code}
                  </span>
                )}
              </div>

              <div className="p-4 flex flex-col flex-1 gap-2.5">
                <h3 className="text-[15px] font-bold text-[#0F172A] group-hover:text-[#EA580C] transition-colors leading-snug m-0 line-clamp-2">
                  <BilingualText vi={titleVi} en={titleEn} />
                </h3>

                {(descVi || descEn) && (
                  <p className="text-xs text-slate-600 leading-relaxed m-0 line-clamp-2">
                    <BilingualText vi={descVi} en={descEn} />
                  </p>
                )}

                <div className="mt-auto pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-slate-500 font-medium">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {moduleCount > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Layers size={12} className="text-[#EA580C]" />
                        <span>{moduleCount}</span>
                        <BilingualText vi="học phần" en="modules" />
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <BookOpen size={12} className="text-[#EA580C]" />
                      <span>{lessonCount}</span>
                      <BilingualText vi="bài" en="lessons" />
                    </span>
                    {estimatedDuration > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} className="text-[#EA580C]" />
                        <span>{estimatedDuration}</span>
                        <BilingualText vi="phút" en="m" />
                      </span>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#EA580C] group-hover:translate-x-0.5 transition-transform">
                    <BilingualText vi="Xem khóa học" en="View course" />
                    <ArrowRight size={13} />
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
