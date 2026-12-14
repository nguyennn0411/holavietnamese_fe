/**
 * Trang chi tiết kịch bản trước khi bắt đầu hội thoại.
 */
import React, { useCallback } from 'react';
import { useParams, Link, generatePath } from 'react-router-dom';
import { ArrowLeft, MapPin, Play, MessageCircle, Loader2, RotateCcw, AlertTriangle } from 'lucide-react';
import { BilingualText } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { aiRoleplayService } from '@/features/ai/api/aiRoleplayService';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { ROUTES } from '@/constants/routes';
import { useTranslation } from 'react-i18next';

export function ScenarioDetailPage() {
  const { id } = useParams();
  const { i18n } = useTranslation();
  const isVi = (i18n?.resolvedLanguage || i18n?.language || 'vi').startsWith('vi');

  const resource = useAsyncResource(
    useCallback(
      (signal) => aiRoleplayService.fetchScenarioDetail(id, { signal }),
      [id],
    ),
  );

  const scenario =
    resource.data && String(resource.data.id) === String(id)
      ? resource.data
      : null;

  const isNotFound = Boolean(
    resource.error &&
    (resource.error.status === 404 ||
      resource.error.response?.status === 404 ||
      resource.error.status === 400 ||
      /not found/i.test(String(resource.error.message || ''))),
  );

  if (resource.loading && !scenario) {
    return (
      <div className="w-full max-w-full px-0 py-10 space-y-6" aria-busy="true">
        <div className="h-4 w-56 rounded-lg bg-slate-200/70 animate-pulse" />
        <div className="bg-white/95 rounded-3xl border border-[#E8E5DF]/80 p-8 sm:p-12 shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex gap-2">
                <div className="h-6 w-20 rounded-full bg-slate-200/70 animate-pulse" />
                <div className="h-6 w-24 rounded-full bg-slate-200/70 animate-pulse" />
                <div className="h-6 w-28 rounded-full bg-slate-200/70 animate-pulse" />
              </div>
              <div className="h-10 w-3/4 rounded-xl bg-slate-200/80 animate-pulse" />
              <div className="h-16 w-full rounded-xl bg-slate-100 animate-pulse" />
              <div className="h-12 w-56 rounded-2xl bg-slate-200/70 animate-pulse" />
            </div>
            <div className="lg:col-span-5 min-h-[260px] rounded-2xl bg-slate-100 animate-pulse flex items-center justify-center">
              <Loader2 size={28} className="animate-spin text-[#FF7A00]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (resource.error && !scenario && !isNotFound) {
    return (
      <div className="w-full max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <AlertTriangle size={36} className="text-amber-500 mx-auto" />
        <h2 className="text-xl font-black text-[#253044]">
          <BilingualText vi="Không thể tải chi tiết kịch bản" en="Unable to load scenario details" />
        </h2>
        <p className="text-sm text-[#64748B]">
          <BilingualText
            vi="Đã xảy ra lỗi kết nối khi tải kịch bản này. Vui lòng thử lại."
            en="A network or server error occurred while loading this scenario. Please try again."
          />
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => resource.reload()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#FF7A00] text-white text-xs font-bold shadow-md hover:bg-[#C2410C] transition-all cursor-pointer"
          >
            <RotateCcw size={14} />
            <span><BilingualText vi="Thử lại" en="Retry" /></span>
          </button>
          <Link
            to={ROUTES.AI_SCENARIOS}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl border border-[#E8E5DF] bg-white text-[#253044] text-xs font-bold hover:bg-[#FFF7E8] transition-all"
          >
            <span><BilingualText vi="Quay lại Danh sách kịch bản" en="Back to Scenario List" /></span>
          </Link>
        </div>
      </div>
    );
  }

  if (!scenario) {
    return (
      <div className="w-full max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <MessageCircle size={36} className="text-amber-500 mx-auto" />
        <h2 className="text-xl font-black text-[#253044]">
          <BilingualText vi="Không tìm thấy kịch bản này" en="Scenario not found" />
        </h2>
        <p className="text-sm text-[#64748B]">
          <BilingualText vi="Kịch bản này không tồn tại hoặc hiện không khả dụng." en="This scenario does not exist or is currently unavailable." />
        </p>
        <Link
          to={ROUTES.AI_SCENARIOS}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#FF7A00] text-white text-xs font-bold shadow-md hover:bg-[#C2410C] transition-all"
        >
          <span><BilingualText vi="Quay lại Danh sách kịch bản" en="Back to Scenario List" /></span>
        </Link>
      </div>
    );
  }

  const startRoleplayHref = generatePath(ROUTES.AI_ROLEPLAY, { id: scenario.id });

  return (
    <div className="relative w-full min-h-[calc(100vh-80px)] overflow-hidden">
      <div className="relative z-10 w-full max-w-full px-0 py-6 space-y-8 text-left">
        {/* Breadcrumb Navigation */}
        <nav className="flex items-center gap-2 text-xs font-bold text-[#64748B]">
          <Link
            to="/ai-scenarios"
            className="text-[#FF7A00] hover:underline flex items-center gap-1"
          >
            <ArrowLeft size={14} />
            <span><BilingualText vi="Danh sách kịch bản" en="Scenarios list" /></span>
          </Link>
          <span>/</span>
          <span>{isVi ? (scenario.topicLabelVi || scenario.topicLabel) : (scenario.topicLabelEn || scenario.topicLabel)}</span>
          <span>/</span>
          <span className="text-[#253044] font-black truncate max-w-xs">
            <BilingualText vi={scenario.titleVi || scenario.title} en={scenario.titleEn || scenario.title} />
          </span>
        </nav>

        {/* Hero Header Section */}
        <section className="bg-white/95 backdrop-blur-md rounded-3xl border border-[#E8E5DF]/80 p-8 sm:p-12 shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Info Column (7 cols) */}
            <div className="lg:col-span-7 space-y-4">
              {/* Badges Ribbon */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-[#FF7A00] text-white text-[10px] font-black uppercase tracking-wider shadow-2xs">
                  {isVi ? (scenario.levelLabelVi || scenario.levelLabel) : (scenario.levelLabelEn || scenario.levelLabel)}
                </span>
                <span className="px-3 py-1 rounded-full bg-[#253044] text-white text-[10px] font-bold uppercase tracking-wider">
                  {isVi ? (scenario.topicLabelVi || scenario.topicLabel) : (scenario.topicLabelEn || scenario.topicLabel)}
                </span>
                <span className="px-3 py-1 rounded-full bg-[#FFFCF7] border border-[#E8E5DF] text-[#253044] text-[11px] font-bold flex items-center gap-1">
                  <MapPin size={12} className="text-[#FF7A00]" />
                  <span>{isVi ? (scenario.destinationVi || scenario.destination) : (scenario.destinationEn || scenario.destination)}</span>
                </span>
                <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
                  <BilingualText vi="Độ khó:" en="Difficulty:" /> {isVi ? (scenario.difficultyVi || scenario.difficulty) : (scenario.difficultyEn || scenario.difficulty)}
                </span>
              </div>

              {/* Title */}
              <h1 className="text-2xl sm:text-4xl font-black text-[#253044] tracking-tight leading-tight">
                <BilingualText vi={scenario.titleVi || scenario.title} en={scenario.titleEn || scenario.title} />
              </h1>

              {/* Overview */}
              <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
                {isVi ? (scenario.overviewVi || scenario.overview) : (scenario.overviewEn || scenario.overview)}
              </p>

              {/* Primary Action Button */}
              <div className="pt-2">
                <Link
                  to={startRoleplayHref}
                  className="inline-flex items-center gap-2.5 px-8 py-4 rounded-2xl bg-[#FF7A00] hover:bg-[#C2410C] text-white font-black text-sm shadow-[0_4px_0_#C2410C] active:translate-y-1 active:shadow-none transition-all hover:scale-102"
                >
                  <Play size={16} fill="currentColor" />
                  <span><BilingualText vi="Bắt đầu phiên Roleplay ngay" en="Start Roleplay Session Now" /></span>
                </Link>
              </div>
            </div>

            {/* Right Media Preview (5 cols) */}
            <div className="lg:col-span-5 aspect-[16/10] lg:aspect-auto h-full min-h-[320px] rounded-2xl sm:rounded-3xl overflow-hidden border border-[#E8E5DF]/80 shadow-md">
              <ContentImage
                src={scenario.coverImage}
                alt={isVi ? (scenario.titleVi || scenario.title) : (scenario.titleEn || scenario.title)}
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* 2-Column Detail Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column (7 cols): Roles & Objectives */}
          <div className="lg:col-span-7 space-y-6">
            {/* 1. Character Roles Split Box */}
            <section className="bg-white/95 backdrop-blur-md rounded-3xl border border-[#E8E5DF]/80 p-6 shadow-xs space-y-4">
              <h2 className="text-base font-black text-[#253044] flex items-center gap-2">
                <span><BilingualText vi="Phân vai trong kịch bản" en="Scenario Roles" /></span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* AI Role Card */}
                <div className="p-4 rounded-2xl bg-[#FFF7E8] border border-[#E8E5DF] space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl shrink-0">
                      {scenario.aiRole.avatar}
                    </span>
                    <div>
                      <span className="text-[10px] font-black uppercase text-[#FF7A00] tracking-wider block">
                        <BilingualText vi="Nhân vật AI" en="AI Character" />
                      </span>
                      <h3 className="text-sm font-black text-[#253044]">
                        {scenario.aiRole.name}
                      </h3>
                    </div>
                  </div>
                  <p className="text-xs text-[#64748B] leading-relaxed pt-1 border-t border-[#E8E5DF]/40">
                    {isVi ? (scenario.aiRole?.toneVi || scenario.aiRole?.tone) : (scenario.aiRole?.toneEn || scenario.aiRole?.tone)}
                  </p>
                </div>

                {/* Learner Role Card */}
                <div className="p-4 rounded-2xl bg-[#FFFCF7] border border-[#E8E5DF] space-y-2">
                  <div className="flex items-center gap-3">
                    <div>
                      <span className="text-[10px] font-black uppercase text-[#253044] tracking-wider block">
                        <BilingualText vi="Bạn đóng vai" en="Your Role" />
                      </span>
                      <h3 className="text-sm font-black text-[#253044]">
                        {isVi ? (scenario.learnerRole?.roleVi || scenario.learnerRole?.role) : (scenario.learnerRole?.roleEn || scenario.learnerRole?.role)}
                      </h3>
                    </div>
                  </div>
                  <p className="text-xs text-[#64748B] leading-relaxed pt-1 border-t border-[#E8E5DF]/40">
                    {isVi ? (scenario.learnerRole?.contextVi || scenario.learnerRole?.context) : (scenario.learnerRole?.contextEn || scenario.learnerRole?.context)}
                  </p>
                </div>
              </div>
            </section>

            {/* 2. Mission Objectives Checklist */}
            <section className="bg-white/95 backdrop-blur-md rounded-3xl border border-[#E8E5DF]/80 p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-black text-[#253044] flex items-center gap-2">
                    <span><BilingualText vi="Mục tiêu cần hoàn thành" en="Objectives to Complete" /></span>
                </h2>
                <span className="text-xs font-bold text-[#FF7A00] bg-[#FFF0DC] px-2.5 py-0.5 rounded-full">
                  {scenario.objectives.length} <BilingualText vi="nhiệm vụ" en="tasks" />
                </span>
              </div>

              <div className="space-y-2.5">
                {scenario.objectives.map((task, i) => (
                  <div
                    key={task.id}
                    className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#FFFCF7] border border-[#E8E5DF]/70"
                  >
                    <span className="w-6 h-6 rounded-full bg-[#FF7A00] text-white flex items-center justify-center text-xs font-black shrink-0 shadow-2xs">
                      {i + 1}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-[#253044]">
                      {isVi ? (task.labelVi || task.label) : (task.labelEn || task.label)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right Column (5 cols): Vocabulary & Culture Hints */}
          <div className="lg:col-span-5 space-y-6">
            {/* Vocabulary & Phrase Hints */}
            <section className="bg-white/95 backdrop-blur-md rounded-3xl border border-[#E8E5DF]/80 p-6 shadow-xs space-y-4">
              <h2 className="text-base font-black text-[#253044] flex items-center gap-2">
                <span><BilingualText vi="Mẫu câu & Từ vựng gợi ý" en="Suggested Phrases & Vocabulary" /></span>
              </h2>

              <div className="space-y-2">
                {scenario.vocabularyHints.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-2xl bg-[#FFF7E8] border border-[#E8E5DF]/70 space-y-0.5"
                  >
                    <div className="text-xs sm:text-sm font-black text-[#FF7A00]">
                      “{item.word}”
                    </div>
                    <div className="text-xs text-[#64748B]">
                      {item.meaning}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Cultural Tip Card */}
            {(scenario.culturalTipVi || scenario.culturalTip) && (
              <section className="bg-gradient-to-br from-[#FFF7E8] to-[#FFFCF7] rounded-3xl border border-[#E8E5DF] p-6 shadow-xs space-y-2">
                <div className="flex items-center gap-2 text-xs font-black uppercase text-[#FF7A00] tracking-wider">
                  <span><BilingualText vi="Mẹo văn hóa thực tế:" en="Real-life Cultural Tips:" /></span>
                </div>
                <p className="text-xs sm:text-sm text-[#253044] leading-relaxed">
                  {isVi ? (scenario.culturalTipVi || scenario.culturalTip) : (scenario.culturalTipEn || scenario.culturalTip)}
                </p>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
