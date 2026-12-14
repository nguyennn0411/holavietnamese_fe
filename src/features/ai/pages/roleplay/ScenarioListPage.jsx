/**
 * Trang danh sách kịch bản hội thoại AI (lọc theo cấp độ, chủ đề).
 */
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { MapPin, Target, Play, MessageSquare } from 'lucide-react';
import { BilingualText, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';
import SearchFilterToolbar from '@/shared/components/common/SearchFilterToolbar';
import { aiRoleplayService } from '@/features/ai/api/aiRoleplayService';
import { useTranslation } from 'react-i18next';

export function ScenarioListPage() {
  const { i18n } = useTranslation();
  const isVi = (i18n?.resolvedLanguage || i18n?.language || 'vi').startsWith('vi');
  const bLabel = useBilingualLabel();
  const [search, setSearch] = useState('');
  const [selectedLevel, setSelectedLevel] = useState('all');
  const [selectedTopic, setSelectedTopic] = useState('all');
  const [, setDbRevision] = useState(0);

  useEffect(() => {
    aiRoleplayService.fetchScenarios().then(() => {
      setDbRevision(v => v + 1);
    });
  }, []);

  const levels = aiRoleplayService.getLevels();
  const topics = aiRoleplayService.getTopics();
  const scenarios = aiRoleplayService.listScenarios({
    search,
    level: selectedLevel,
    topic: selectedTopic,
  });

  const handleResetFilters = () => {
    setSearch('');
    setSelectedLevel('all');
    setSelectedTopic('all');
  };

  const isFiltered = search || selectedLevel !== 'all' || selectedTopic !== 'all';

  return (
    <div className="relative w-full min-h-[calc(100vh-80px)] overflow-hidden">
      <div className="relative z-10 w-full max-w-full px-0 py-6 space-y-8 text-left">
        {/* Header Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#FFF7E8] via-[#F7F0E3] to-[#EEE3D1] border border-[#E8E5DF] p-8 sm:p-12 shadow-sm">
          <div className="relative z-10 max-w-4xl space-y-3">
            <div className="inline-flex items-center px-3.5 py-1 rounded-full bg-[#FFF0DC] border border-[#E7B59D] text-[#FF7A00] text-xs font-black uppercase tracking-wider shadow-2xs">
              <span><BilingualText vi="50+ Tình huống giao tiếp • Real-Life Scenarios" en="50+ Real-Life Conversation Scenarios" /></span>
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-[#253044] tracking-tight leading-tight">
              <BilingualText vi="Kịch Bản Nhập Vai Thực Tế" en="Real-Life Roleplay Scenarios" />
            </h1>

            <p className="text-base sm:text-lg text-[#64748B] leading-relaxed max-w-3xl">
              <BilingualText
                vi="Luyện phản xạ giao tiếp tự nhiên cùng AI trong các bối cảnh đời thực: từ gọi món phở Bát Đàn, trả giá chợ Bến Thành cho đến hỏi đường phố cổ và giao lưu bạn bè."
                en="Practice natural communication reflexes with AI in real-life contexts: from ordering pho at Bat Dan, bargaining at Ben Thanh market to asking for directions in the Old Quarter and socializing with friends."
              />
            </p>

            <div className="pt-2 flex items-center gap-3">
              <Link
                to="/ai-tutor"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-[#FFF7E8] border border-[#E8E5DF] text-[#253044] hover:text-[#FF7A00] text-xs font-bold shadow-2xs transition-all"
              >
                <span><BilingualText vi="Trò chuyện tự do với AI Tutor →" en="Free Chat with AI Tutor →" /></span>
              </Link>
            </div>
          </div>
        </section>

        {/* Standardized Search & Filter Toolbar */}
        <SearchFilterToolbar
          heading={
            <BilingualText
              vi="Bạn muốn luyện tập tình huống nào?"
              en="Which situation would you like to practice?"
            />
          }
          placeholder={bLabel(
            'Tìm theo tên, địa danh hoặc bối cảnh...',
            'Search by name, destination, or context...'
          )}
          searchValue={search}
          onSearchChange={setSearch}
          searchAriaLabel={bLabel('Tìm kiếm kịch bản', 'Search scenarios')}
          clearAriaLabel={bLabel('Xóa tìm kiếm', 'Clear search')}
          fields={[
            {
              id: 'level',
              label: <BilingualText vi="Trình độ" en="Level" />,
              ariaLabel: bLabel('Lọc theo trình độ', 'Filter by level'),
              value: selectedLevel,
              onChange: setSelectedLevel,
              options: levels.map((lvl) => ({
                value: lvl.id,
                label: isVi ? lvl.labelVi || lvl.label : lvl.labelEn || lvl.label,
              })),
            },
            {
              id: 'topic',
              label: <BilingualText vi="Chủ đề" en="Topic" />,
              ariaLabel: bLabel('Lọc theo chủ đề', 'Filter by topic'),
              value: selectedTopic,
              onChange: setSelectedTopic,
              options: topics.map((t) => ({
                value: t.id,
                label: isVi ? t.labelVi || t.label : t.labelEn || t.label,
              })),
            },
          ]}
          showReset={Boolean(isFiltered)}
          resetLabel={<BilingualText vi="Đặt lại bộ lọc" en="Reset filters" />}
          onReset={handleResetFilters}
        />

        {/* Results Header */}
        <div className="flex items-center justify-between text-sm px-1">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-black text-[#253044]">
              <BilingualText vi="Danh sách kịch bản" en="Scenario List" />
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-[#FFFCF7] border border-[#E8E5DF] text-xs font-bold text-[#FF7A00]">
              {scenarios.length} <BilingualText vi="tình huống" en="scenarios" />
            </span>
          </div>
        </div>

        {/* Scenarios Grid */}
        {scenarios.length === 0 ? (
          <div className="text-center py-16 px-6 bg-white/90 backdrop-blur-md rounded-3xl border border-[#E8E5DF] space-y-3">
            <MessageSquare size={36} className="text-stone-400 mx-auto" />
            <h3 className="text-lg font-bold text-[#253044]">
              <BilingualText vi="Không tìm thấy kịch bản phù hợp" en="No matching scenarios found" />
            </h3>
            <p className="text-xs sm:text-sm text-[#64748B] max-w-md mx-auto">
              <BilingualText
                vi='Hãy thử chọn cấp độ khác hoặc bấm "Đặt lại bộ lọc" để xem danh sách đầy đủ.'
                en='Try selecting another level or click "Reset filters" to view the full list.'
              />
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-2 px-5 py-2.5 rounded-xl bg-[#FF7A00] text-white text-xs font-bold shadow-xs hover:bg-[#C2410C] transition-colors"
            >
              <BilingualText vi="Xem tất cả kịch bản" en="View all scenarios" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6 xl:gap-8">
            {scenarios.map((sc) => (
              <motion.div
                key={sc.id}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.2 }}
                className="bg-white/95 backdrop-blur-md rounded-3xl border border-[#E8E5DF]/80 overflow-hidden shadow-xs hover:shadow-xl hover:border-[#FF7A00]/60 transition-all flex flex-col justify-between group"
              >
                {/* Media Image with Badges */}
                <div className="relative aspect-[16/9.5] overflow-hidden bg-stone-100">
                  <ContentImage
                    src={sc.thumbnail}
                    alt={isVi ? (sc.titleVi || sc.title) : (sc.titleEn || sc.title)}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />

                  {/* Destination Tag */}
                  <div className="absolute top-3 left-3 flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-md text-[#253044] border border-[#E8E5DF] text-[11px] font-bold shadow-xs">
                    <MapPin size={12} className="text-[#F97316]" />
                    <span>{isVi ? (sc.destinationVi || sc.destination) : (sc.destinationEn || sc.destination)}</span>
                  </div>

                  {/* Level Badge */}
                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#FF7A00] text-white text-[10px] font-black uppercase tracking-wider shadow-xs">
                    {isVi ? (sc.levelLabelVi || sc.level) : (sc.levelLabelEn || sc.level)}
                  </div>

                  {/* Title Overlay in Photo */}
                  <div className="absolute bottom-3 inset-x-3 text-white">
                    <span className="text-[10px] font-black uppercase text-[#FFCD00] tracking-wider block truncate">
                      {isVi ? (sc.topicLabelVi || sc.topicLabel) : (sc.topicLabelEn || sc.topicLabel)} • {isVi ? (sc.durationVi || sc.duration) : (sc.durationEn || sc.duration)}
                    </span>
                    <h3 className="!text-white text-base sm:text-lg font-black truncate drop-shadow-sm mt-0.5">
                      <BilingualText vi={sc.titleVi || sc.title} en={sc.titleEn || sc.title} />
                    </h3>
                  </div>
                </div>

                {/* Body Content */}
                <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                  <div className="space-y-3">
                    <p className="text-sm text-[#5C4D42] line-clamp-2 leading-relaxed">
                      {isVi ? (sc.overviewVi || sc.overview) : (sc.overviewEn || sc.overview)}
                    </p>

                    {/* Role Play Snapshot Box */}
                    <div className="p-3.5 rounded-2xl bg-[#FFFCF7] border border-[#E8E5DF]/70 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="text-[#FF7A00] font-bold flex items-center gap-1 shrink-0 max-w-[55%]">
                          <span className="shrink-0">AI:</span>
                          <span className="text-[#253044] truncate">{sc.aiRole.name}</span>
                        </span>
                        <span
                          className="text-[11px] text-[#64748B] italic truncate min-w-0 text-right"
                          title={isVi ? (sc.aiRole?.roleVi || sc.aiRole?.role) : (sc.aiRole?.roleEn || sc.aiRole?.role)}
                        >
                          ({isVi ? (sc.aiRole?.roleVi || sc.aiRole?.role) : (sc.aiRole?.roleEn || sc.aiRole?.role)})
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#E8E5DF]/40 min-w-0">
                        <span className="text-[#253044] font-bold flex items-center gap-1 min-w-0 flex-1">
                          <span className="shrink-0"><BilingualText vi="Bạn:" en="You:" /></span>
                          <span
                            className="truncate"
                            title={isVi ? (sc.learnerRole?.roleVi || sc.learnerRole?.role) : (sc.learnerRole?.roleEn || sc.learnerRole?.role)}
                          >
                            {isVi ? (sc.learnerRole?.roleVi || sc.learnerRole?.role) : (sc.learnerRole?.roleEn || sc.learnerRole?.role)}
                          </span>
                        </span>
                        <span className="text-[11px] text-emerald-700 font-bold flex items-center gap-1 shrink-0 whitespace-nowrap">
                          <Target size={11} className="shrink-0" />
                          <span>{sc.objectives.length} <BilingualText vi="nhiệm vụ" en="tasks" /></span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="pt-2 border-t border-[#E8E5DF]/40 flex items-center gap-2">
                    <Link
                      to={`/ai-scenarios/${sc.id}`}
                      className="flex-1 py-3 px-3 rounded-2xl bg-white hover:bg-[#FFF7E8] border border-[#E8E5DF] text-[#253044] text-xs sm:text-sm font-black text-center transition-colors"
                    >
                      <BilingualText vi="Chi tiết" en="Details" />
                    </Link>
                    <Link
                      to={`/ai-roleplay/${sc.id}`}
                      className="flex-1 py-3 px-3 rounded-2xl bg-[#FF7A00] hover:bg-[#C2410C] text-white text-xs sm:text-sm font-black text-center shadow-xs transition-colors"
                    >
                      <BilingualText vi="Nhập vai →" en="Roleplay →" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
