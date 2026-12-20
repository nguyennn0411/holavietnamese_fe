/**
 * Trang thành tích: huy hiệu đã đạt/chưa đạt theo danh mục và hạng.
 */
import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  Clock,
  Flame,
  Lock,
  Medal,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { learnerService } from '@/features/learning/api/learnerService';
import { BilingualText, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { PageHeader } from '@/shared/components/common/Ui';
import { badgeDescription, badgeName } from '@/features/learning/progress/utils/badgeText';
import { CountingNumber } from '@/shared/components/common/animate';
import '@/features/account/styles/account-redesign.css';

// Thông tin danh mục và các hạng huy chương.
const CATEGORY_META = {
  LESSON: { label: 'Bài học', labelEn: 'Lessons', icon: BookOpen, color: '#EA580C', bg: '#FFF0DC' },
  STREAK: { label: 'Chuỗi học', labelEn: 'Streaks', icon: Flame, color: '#F97316', bg: '#FFEDD5' },
  VOCABULARY: { label: 'Từ vựng', labelEn: 'Vocabulary', icon: Sparkles, color: '#059669', bg: '#D1FAE5' },
  QUIZ: { label: 'Kiểm tra', labelEn: 'Quizzes', icon: Award, color: '#D97706', bg: '#FEF3C7' },
  AI_TUTOR: { label: 'Giao tiếp AI', labelEn: 'AI Tutor', icon: Bot, color: '#2563EB', bg: '#DBEAFE' },
};

const MEDAL_TIERS = [
  { level: 1, titleVi: 'Tân Binh Đồng', titleEn: 'Bronze Novice', tier: 'Đồng', tierEn: 'Bronze', minXp: 0, color: '#B45309', bg: '#FEF3C7' },
  { level: 2, titleVi: 'Tập Sự Đồng', titleEn: 'Bronze Apprentice', tier: 'Đồng', tierEn: 'Bronze', minXp: 100, color: '#B45309', bg: '#FEF3C7' },
  { level: 3, titleVi: 'Khám Phá Bạc', titleEn: 'Silver Explorer', tier: 'Bạc', tierEn: 'Silver', minXp: 300, color: '#64748B', bg: '#F1F5F9' },
  { level: 4, titleVi: 'Chăm Chỉ Bạc', titleEn: 'Silver Scholar', tier: 'Bạc', tierEn: 'Silver', minXp: 600, color: '#64748B', bg: '#F1F5F9' },
  { level: 5, titleVi: 'Tinh Anh Vàng', titleEn: 'Gold Adept', tier: 'Vàng', tierEn: 'Gold', minXp: 1000, color: '#D97706', bg: '#FFFBEB' },
  { level: 6, titleVi: 'Bậc Thầy Vàng', titleEn: 'Gold Master', tier: 'Vàng', tierEn: 'Gold', minXp: 1500, color: '#D97706', bg: '#FFFBEB' },
  { level: 7, titleVi: 'Ngôn Ngữ Bạch Kim', titleEn: 'Platinum Linguist', tier: 'Bạch Kim', tierEn: 'Platinum', minXp: 2500, color: '#0284C7', bg: '#E0F2FE' },
  { level: 8, titleVi: 'Huyền Thoại Kim Cương', titleEn: 'Diamond Legend', tier: 'Kim Cương', tierEn: 'Diamond', minXp: 4000, color: '#7C3AED', bg: '#EDE9FE' },
];

// Định dạng ngày đạt.
function formatUnlockedDate(dateStr, lang = 'vi') {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return String(dateStr);
    return new Intl.DateTimeFormat(lang === 'vi' ? 'vi-VN' : 'en-US', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return String(dateStr);
  }
}

// Trang thành tích.
export function AchievementsPage() {
  const lang = useTextLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState('badges'); // 'badges' | 'medals'
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'unlocked' | 'locked'

  const [badges, setBadges] = useState([]);
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [badgesError, setBadgesError] = useState('');
  const [progressError, setProgressError] = useState('');

  const [selectedReward, setSelectedReward] = useState(null);
  const [notFoundRewardId, setNotFoundRewardId] = useState(null);

  const loadData = useCallback(async ({ showSpinner = false } = {}) => {
    if (showSpinner) setLoading(true);
    const [badgesOutcome, progressOutcome] = await Promise.allSettled([
      learnerService.getAchievements(),
      learnerService.getProgressData(),
    ]);

    if (badgesOutcome.status === 'fulfilled') {
      const res = badgesOutcome.value;
      const list = Array.isArray(res)
        ? res
        : Array.isArray(res?.badges)
          ? res.badges
          : Array.isArray(res?.content)
            ? res.content
            : null;
      if (list) {
        setBadges(list);
        setBadgesError('');
      } else {
        setBadgesError(
          bilingualLabel(
            'Dữ liệu huy hiệu trả về không đúng định dạng.',
            'Achievement data returned in an unexpected format.'
          )
        );
      }
    } else {
      const msg =
        badgesOutcome.reason?.response?.data?.message ||
        badgesOutcome.reason?.message ||
        bilingualLabel('Không thể tải danh sách huy hiệu từ máy chủ.', 'Could not load achievement badges from the server.');
      setBadgesError(msg);
    }

    if (progressOutcome.status === 'fulfilled') {
      const res = progressOutcome.value;
      if (res && typeof res === 'object' && !Array.isArray(res)) {
        setProgress(res);
        setProgressError('');
      } else {
        setProgressError(
          bilingualLabel(
            'Dữ liệu tiến độ XP trả về không đúng định dạng.',
            'XP progress data returned in an unexpected format.'
          )
        );
      }
    } else {
      const msg =
        progressOutcome.reason?.response?.data?.message ||
        progressOutcome.reason?.message ||
        bilingualLabel('Không thể tải tiến độ XP từ máy chủ.', 'Could not load XP progress from the server.');
      setProgressError(msg);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Synchronous update on real-time SSE notifications (Requirement 3)
  useEffect(() => {
    const handleRewardEvent = () => {
      loadData();
    };
    window.addEventListener('reward:received', handleRewardEvent);
    window.addEventListener('notification:received', handleRewardEvent);
    return () => {
      window.removeEventListener('reward:received', handleRewardEvent);
      window.removeEventListener('notification:received', handleRewardEvent);
    };
  }, [loadData]);

  // Handle URL query targetId (?badgeId=... or ?medalId=...) (Requirement 4 & 7)
  useEffect(() => {
    const badgeIdParam = searchParams.get('badgeId');
    const medalIdParam = searchParams.get('medalId');

    if (badgeIdParam && badges.length > 0) {
      const matched = badges.find((b) => String(b.id) === String(badgeIdParam) || b.code === badgeIdParam);
      if (matched) {
        setSelectedReward({ type: 'badge', data: matched });
        setNotFoundRewardId(null);
        setActiveTab('badges');
      } else {
        setSelectedReward(null);
        setNotFoundRewardId(badgeIdParam);
      }
    } else if (medalIdParam) {
      const levelNum = Number(medalIdParam);
      const matched = MEDAL_TIERS.find((m) => m.level === levelNum);
      if (matched) {
        setSelectedReward({ type: 'medal', data: matched });
        setNotFoundRewardId(null);
        setActiveTab('medals');
      } else {
        setSelectedReward(null);
        setNotFoundRewardId(medalIdParam);
      }
    }
  }, [searchParams, badges]);

  const closeModal = () => {
    setSelectedReward(null);
    setNotFoundRewardId(null);
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('badgeId');
    newParams.delete('medalId');
    setSearchParams(newParams, { replace: true });
  };

  const unlockedBadgesCount = useMemo(() => {
    return badges.filter((b) => b.isUnlocked === true || b.unlocked === true).length;
  }, [badges]);

  const hasProgress = Boolean(progress);
  const userLevel = Number(progress?.currentLevel ?? 1);
  const userXp = Number(progress?.totalXp ?? 0);
  const unlockedMedalsCount = useMemo(() => {
    if (!hasProgress) return 0;
    return MEDAL_TIERS.filter((m) => userLevel >= m.level).length;
  }, [hasProgress, userLevel]);

  const nextLevelRequiredXp =
    progress?.nextLevelRequiredXp != null ? Number(progress.nextLevelRequiredXp) : null;
  const isMaxLevel =
    hasProgress &&
    nextLevelRequiredXp != null &&
    nextLevelRequiredXp <= userXp &&
    Number(progress?.levelProgressPercent ?? 0) >= 100;
  const remainingXp =
    nextLevelRequiredXp != null && !isMaxLevel ? Math.max(0, nextLevelRequiredXp - userXp) : 0;
  const levelProgressPct = useMemo(() => {
    if (!hasProgress) return 0;
    if (progress?.levelProgressPercent != null) {
      return Math.min(100, Math.max(0, Number(progress.levelProgressPercent)));
    }
    if (nextLevelRequiredXp == null || nextLevelRequiredXp <= 0) return 0;
    return Math.min(100, Math.max(0, Math.round((userXp / nextLevelRequiredXp) * 100)));
  }, [hasProgress, progress?.levelProgressPercent, nextLevelRequiredXp, userXp]);

  const levelTitleVi = progress?.levelTitle || 'Tập Sự Khởi Đầu';
  const levelTitleEn = progress?.levelTitleEn || progress?.levelTitle || 'Novice Beginner';

  // Close modal with Escape key
  useEffect(() => {
    if (!selectedReward && !notFoundRewardId) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const filteredBadges = useMemo(() => {
    return badges.filter((b) => {
      const isUnlocked = b.isUnlocked === true || b.unlocked === true;
      if (categoryFilter !== 'all' && b.category !== categoryFilter) return false;
      if (statusFilter === 'unlocked' && !isUnlocked) return false;
      if (statusFilter === 'locked' && isUnlocked) return false;
      return true;
    });
  }, [badges, categoryFilter, statusFilter]);

  if (loading) {
    return (
      <section className="account-page achieve-page mx-auto w-full max-w-none px-0 py-6 sm:py-8">
        <div className="achieve-loading">
          <span className="inline-block h-9 w-9 animate-spin rounded-full border-4 border-[#EA580C] border-t-transparent" />
          <p className="mt-3 text-sm font-semibold text-[#64748B]">
            <BilingualText vi="Đang tải thành tích..." en="Loading achievements..." />
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="account-page achieve-page mx-auto w-full max-w-none px-0 py-6 sm:py-8 space-y-6 sm:space-y-8">
      {/* 1. Consistent Page Header */}
      <div className="achieve-hero">
        <PageHeader
          eyebrow={<BilingualText vi="Hành trình vinh danh" en="Milestones & Honors" />}
          title={<BilingualText vi="Thành tích" en="Achievements" />}
          description={
            <BilingualText
              vi="Tôn vinh hành trình kiên trì, từng cột mốc XP và các huy hiệu học tập tiếng Việt của bạn."
              en="Celebrate your consistency, XP milestones, and Vietnamese learning achievements."
            />
          }
        />
        <div className="achieve-hero__mark" aria-hidden="true">
          <Trophy size={34} strokeWidth={1.8} />
        </div>
      </div>

      {progressError && (
        <div className="achieve-error-card" role="alert">
          <div className="achieve-error-card__body">
            <AlertCircle size={18} className="shrink-0 mt-0.5" />
            <div>
              <strong>
                <BilingualText vi="Không thể tải dữ liệu tiến độ XP" en="Unable to load XP progress" />
              </strong>
              <p>{progressError}</p>
            </div>
          </div>
          <button
            type="button"
            className="achieve-retry-btn"
            onClick={() => loadData({ showSpinner: true })}
          >
            <RotateCcw size={14} />
            <BilingualText vi="Thử lại" en="Retry" />
          </button>
        </div>
      )}

      {/* 2. Overall Achievement Statistics (3 equal-width cards on desktop/laptop) */}
      <div className="achieve-kpis">
        <div className="achieve-kpi">
          <span className="achieve-kpi__label">
            <Zap size={14} className="text-[#EA580C]" />
            <BilingualText vi="Tổng điểm XP" en="Total XP" />
          </span>
          <strong className="achieve-kpi__value">
            {hasProgress ? (
              <>
                <CountingNumber value={userXp} className="achieve-kpi__primary" />
                <span className="achieve-kpi__unit">XP</span>
              </>
            ) : (
              <span className="achieve-kpi__primary">—</span>
            )}
          </strong>
        </div>

        <div className="achieve-kpi">
          <span className="achieve-kpi__label">
            <Award size={14} className="text-[#EA580C]" />
            <BilingualText vi="Huy hiệu đã mở" en="Badges Unlocked" />
          </span>
          <strong className="achieve-kpi__value">
            {badgesError && badges.length === 0 ? (
              <span className="achieve-kpi__primary">—</span>
            ) : (
              <>
                <CountingNumber value={unlockedBadgesCount} className="achieve-kpi__primary" />
                <span className="achieve-kpi__unit">/ {badges.length}</span>
              </>
            )}
          </strong>
        </div>

        <div className="achieve-kpi">
          <span className="achieve-kpi__label">
            <Medal size={14} className="text-[#EA580C]" />
            <BilingualText vi="Huy chương cấp bậc" en="Tier Medals" />
          </span>
          <strong className="achieve-kpi__value">
            {hasProgress ? (
              <>
                <CountingNumber value={unlockedMedalsCount} className="achieve-kpi__primary" />
                <span className="achieve-kpi__unit">/ {MEDAL_TIERS.length}</span>
              </>
            ) : (
              <span className="achieve-kpi__primary">—</span>
            )}
          </strong>
        </div>
      </div>

      {/* 3. Current XP Level & Progression Card */}
      {hasProgress && (
        <section className="achieve-xp-card">
          <div className="achieve-xp-card__head">
            <div className="achieve-xp-card__title">
              <span className="achieve-xp-card__icon">
                <Trophy size={18} />
              </span>
              <div>
                <h2>
                  <BilingualText
                    vi={`Cấp độ XP ${userLevel}: ${levelTitleVi}`}
                    en={`XP Level ${userLevel}: ${levelTitleEn}`}
                  />
                </h2>
                <p>
                  {nextLevelRequiredXp != null && !isMaxLevel ? (
                    <BilingualText
                      vi={`Cần thêm ${remainingXp} XP để lên Cấp ${userLevel + 1}.`}
                      en={`${remainingXp} XP remaining to reach Level ${userLevel + 1}.`}
                    />
                  ) : (
                    <BilingualText
                      vi="Bạn đã đạt cấp độ XP cao nhất hiện có — tiếp tục duy trì phong độ nhé!"
                      en="You have reached the highest XP level — keep up the great momentum!"
                    />
                  )}
                </p>
              </div>
            </div>

            <div className="achieve-xp-card__meta">
              <strong>{levelProgressPct}%</strong>
              {nextLevelRequiredXp != null && !isMaxLevel && (
                <span>
                  {userXp} / {nextLevelRequiredXp} XP
                </span>
              )}
            </div>
          </div>

          <div className="achieve-xp-track" role="progressbar" aria-valuenow={levelProgressPct} aria-valuemin={0} aria-valuemax={100}>
            <div className="achieve-xp-fill" style={{ width: `${levelProgressPct}%` }} />
          </div>
        </section>
      )}

      {/* 4. Tabs Bar (matching MyLearningPage) */}
      <div
        className="achieve-tabs-bar"
        role="tablist"
        aria-label={bilingualLabel('Danh mục thành tích', 'Achievement sections')}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'badges'}
          onClick={() => setActiveTab('badges')}
          className={`achieve-tab-item ${activeTab === 'badges' ? 'is-active' : ''}`}
        >
          <Award size={16} />
          <BilingualText vi="Huy hiệu thành tích" en="Achievement Badges" />
          <span className="achieve-tab-count">
            {badgesError && badges.length === 0 ? '—' : `${unlockedBadgesCount}/${badges.length}`}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'medals'}
          onClick={() => setActiveTab('medals')}
          className={`achieve-tab-item ${activeTab === 'medals' ? 'is-active' : ''}`}
        >
          <Medal size={16} />
          <BilingualText vi="Huy chương cấp bậc" en="Tier Medals" />
          <span className="achieve-tab-count">
            {hasProgress ? `${unlockedMedalsCount}/${MEDAL_TIERS.length}` : '—'}
          </span>
        </button>
      </div>

      {/* 5 & 6. SECTION 1: BADGES */}
      {activeTab === 'badges' && (
        <section className="space-y-5">
          {/* Category & Status Filters */}
          <div className="achieve-filters-bar">
            <div className="achieve-category-filters">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`achieve-filter-pill ${categoryFilter === 'all' ? 'is-active' : ''}`}
              >
                <BilingualText vi="Tất cả thể loại" en="All categories" />
              </button>
              {Object.entries(CATEGORY_META).map(([key, meta]) => {
                const Icon = meta.icon;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCategoryFilter(key)}
                    className={`achieve-filter-pill ${categoryFilter === key ? 'is-active' : ''}`}
                  >
                    <Icon size={14} />
                    <BilingualText vi={meta.label} en={meta.labelEn} />
                  </button>
                );
              })}
            </div>

            <div className="achieve-status-segment" role="group" aria-label={bilingualLabel('Lọc theo trạng thái', 'Filter by status')}>
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`achieve-status-btn ${statusFilter === 'all' ? 'is-active' : ''}`}
              >
                <BilingualText vi="Toàn bộ" en="All" />
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('unlocked')}
                className={`achieve-status-btn ${statusFilter === 'unlocked' ? 'is-active' : ''}`}
              >
                <BilingualText vi="Đã đạt" en="Unlocked" />
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('locked')}
                className={`achieve-status-btn ${statusFilter === 'locked' ? 'is-active' : ''}`}
              >
                <BilingualText vi="Chưa đạt" en="In progress" />
              </button>
            </div>
          </div>

          {/* Badges Error, Genuinely Empty, Filter Empty, or Grid */}
          {badgesError && badges.length === 0 ? (
            <div className="achieve-error-card" role="alert">
              <div className="achieve-error-card__body">
                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                <div>
                  <strong>
                    <BilingualText vi="Không thể tải danh sách huy hiệu" en="Unable to load achievement badges" />
                  </strong>
                  <p>{badgesError}</p>
                </div>
              </div>
              <button
                type="button"
                className="achieve-retry-btn"
                onClick={() => loadData({ showSpinner: true })}
              >
                <RotateCcw size={14} />
                <BilingualText vi="Thử lại" en="Retry" />
              </button>
            </div>
          ) : badges.length === 0 ? (
            <div className="achieve-empty-state">
              <Award className="mx-auto mb-3 text-stone-300" size={38} />
              <h3>
                <BilingualText vi="Chưa có huy hiệu nào trong hệ thống" en="No achievement badges available yet" />
              </h3>
              <p>
                <BilingualText
                  vi="Danh sách huy hiệu hiện đang trống. Các huy hiệu mới sẽ xuất hiện tại đây khi được kích hoạt."
                  en="The achievement collection is currently empty. Badges will appear here once configured."
                />
              </p>
            </div>
          ) : filteredBadges.length === 0 ? (
            <div className="achieve-empty-state">
              <Award className="mx-auto mb-3 text-stone-300" size={38} />
              <h3>
                <BilingualText vi="Không có huy hiệu phù hợp" en="No matching badges" />
              </h3>
              <p>
                <BilingualText vi="Hãy thử chọn bộ lọc danh mục hoặc trạng thái khác." en="Try selecting a different category or status filter." />
              </p>
            </div>
          ) : (
            <div className="achieve-collection-grid">
              {filteredBadges.map((badge) => {
                const isUnlocked = badge.isUnlocked === true || badge.unlocked === true;
                const catMeta = CATEGORY_META[badge.category] || CATEGORY_META.LESSON;
                const CatIcon = catMeta.icon;
                const progressVal = Number(badge.currentProgress || 0);
                const conditionVal = Number(badge.conditionValue || 1);
                const progressPct = isUnlocked ? 100 : Math.min(99, Math.round((progressVal / conditionVal) * 100));

                return (
                  <button
                    key={badge.id}
                    type="button"
                    onClick={() => setSelectedReward({ type: 'badge', data: badge })}
                    className={`achieve-card ${isUnlocked ? 'is-unlocked' : 'is-locked'}`}
                  >
                    <div className="achieve-card__top">
                      <span
                        className="achieve-cat-tag"
                        style={{ backgroundColor: catMeta.bg, color: catMeta.color }}
                      >
                        <CatIcon size={12} />
                        <BilingualText vi={catMeta.label} en={catMeta.labelEn} />
                      </span>
                      {badge.xpReward > 0 && (
                        <span className="achieve-xp-tag">
                          <Zap size={11} />
                          +{badge.xpReward} XP
                        </span>
                      )}
                    </div>

                    <div className="achieve-card__body">
                      <div className={`achieve-card__art ${isUnlocked ? 'is-unlocked' : 'is-locked'}`}>
                        {badge.iconUrl ? (
                          <img
                            src={badge.iconUrl}
                            alt={badgeName(badge, lang)}
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              e.target.style.display = 'none';
                              if (e.target.nextSibling) e.target.nextSibling.style.display = 'flex';
                            }}
                          />
                        ) : null}
                        <span
                          className="achieve-card__art-fallback"
                          style={{ display: badge.iconUrl ? 'none' : 'flex' }}
                        >
                          {isUnlocked ? <Award size={26} /> : <Lock size={20} />}
                        </span>
                      </div>

                      <div className="achieve-card__copy">
                        <h3>{badgeName(badge, lang)}</h3>
                        <p>{badgeDescription(badge, lang)}</p>
                      </div>
                    </div>

                    <div className="achieve-card__footer">
                      <div className="achieve-card__status-row">
                        {isUnlocked ? (
                          <span className="achieve-earned-tag">
                            <CheckCircle2 size={13} />
                            <BilingualText vi="Đã mở khóa" en="Earned" />
                          </span>
                        ) : (
                          <span className="achieve-progress-text">
                            <BilingualText vi="Tiến độ: " en="Progress: " />
                            <strong>{progressVal}/{conditionVal}</strong>
                          </span>
                        )}
                        <span className="achieve-progress-pct">{progressPct}%</span>
                      </div>

                      <div className="achieve-card__bar">
                        <div
                          className={`achieve-card__bar-fill ${isUnlocked ? 'is-unlocked' : ''}`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>

                      {isUnlocked && badge.unlockedAt && (
                        <div className="achieve-card__date">
                          <Clock size={11} />
                          <span>{formatUnlockedDate(badge.unlockedAt, lang)}</span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 6. SECTION 2: MEDAL TIERS */}
      {activeTab === 'medals' && (
        <section className="space-y-4">
          <div className="achieve-info-banner">
            <BilingualText
              vi="Huy chương cấp bậc ghi nhận cấp độ XP và sự gắn bó dài hạn của bạn — tách biệt với trình độ ngôn ngữ CEFR. Tích lũy XP để thăng hạng qua Đồng, Bạc, Vàng, Bạch Kim và Kim Cương."
              en="Tier medals reflect your XP level and long-term dedication — separate from your CEFR language level. Accumulate XP to advance through Bronze, Silver, Gold, Platinum, and Diamond."
            />
          </div>

          <div className="achieve-collection-grid">
            {MEDAL_TIERS.map((tier) => {
              const isEarned = userLevel >= tier.level;
              const xpNeeded = Math.max(0, tier.minXp - userXp);
              return (
                <button
                  key={tier.level}
                  type="button"
                  onClick={() => setSelectedReward({ type: 'medal', data: tier })}
                  className={`achieve-card achieve-card--medal ${isEarned ? 'is-unlocked' : 'is-locked'}`}
                >
                  <div className="achieve-card__top">
                    <span
                      className="achieve-cat-tag"
                      style={{ backgroundColor: tier.bg, color: tier.color }}
                    >
                      <BilingualText vi={`Hạng ${tier.tier}`} en={`${tier.tierEn} tier`} />
                    </span>
                    <span className="achieve-level-tag">
                      <BilingualText vi={`Cấp XP ${tier.level}`} en={`XP Lv.${tier.level}`} />
                    </span>
                  </div>

                  <div className="achieve-medal-center">
                    <div className={`achieve-card__art achieve-card__art--medal ${isEarned ? 'is-unlocked' : 'is-locked'}`}>
                      {isEarned ? <Medal size={30} /> : <Lock size={22} />}
                    </div>
                    <h3>
                      <BilingualText vi={tier.titleVi} en={tier.titleEn} />
                    </h3>
                    <p>
                      <BilingualText vi={`Mốc yêu cầu: ${tier.minXp} XP`} en={`Requires ${tier.minXp} XP`} />
                    </p>
                  </div>

                  <div className="achieve-card__footer achieve-card__footer--center">
                    {isEarned ? (
                      <span className="achieve-earned-tag">
                        <CheckCircle2 size={13} />
                        <BilingualText vi="Đã đạt danh hiệu" en="Achieved" />
                      </span>
                    ) : (
                      <span className="achieve-progress-text">
                        <BilingualText vi={`Cần thêm ${xpNeeded} XP`} en={`${xpNeeded} XP to go`} />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 7. DETAIL MODAL */}
      <AnimatePresence>
        {(selectedReward || notFoundRewardId) && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              role="dialog"
              aria-modal="true"
              className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E8E5DF] bg-white p-6 shadow-2xl text-left"
            >
              <button
                className="absolute right-4 top-4 hola-close-btn"
                type="button"
                onClick={closeModal}
                aria-label={bilingualLabel("Đóng", "Close")}
              >
                <X size={20} />
              </button>

              {notFoundRewardId ? (
                <div className="py-4 text-center">
                  <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 text-stone-400">
                    <Shield size={28} />
                  </div>
                  <h3 className="text-lg font-bold text-[#253044]">
                    <BilingualText vi="Phần thưởng không tồn tại" en="Reward not found" />
                  </h3>
                  <p className="mt-2 text-sm text-[#64748B] leading-relaxed">
                    <BilingualText
                      vi={`Phần thưởng này (mã: ${notFoundRewardId}) hiện không còn khả dụng hoặc đã được cập nhật trong hệ thống.`}
                      en={`This reward (ID: ${notFoundRewardId}) is no longer available or has been updated.`}
                    />
                  </p>
                  <button
                    type="button"
                    onClick={closeModal}
                    className="achieve-modal-close-btn"
                  >
                    <BilingualText vi="Đã hiểu" en="Got it" />
                  </button>
                </div>
              ) : selectedReward?.type === 'badge' ? (
                <div>
                  <div className="flex items-center gap-3.5 mb-4 pr-8">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-orange-200 bg-[#FFF7E8] text-[#EA580C] overflow-hidden">
                      {selectedReward.data.iconUrl ? (
                        <img
                          src={selectedReward.data.iconUrl}
                          alt={badgeName(selectedReward.data, lang)}
                          className="h-full w-full object-cover"
                          onError={(e) => {
                            e.target.style.display = 'none';
                            if (e.target.nextSibling) e.target.nextSibling.style.display = 'flex';
                          }}
                        />
                      ) : null}
                      <span
                        className="achieve-card__art-fallback"
                        style={{ display: selectedReward.data.iconUrl ? 'none' : 'flex' }}
                      >
                        <Award size={30} />
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="inline-block rounded-md bg-orange-50 border border-orange-200 px-2 py-0.5 text-[10px] font-bold uppercase text-[#EA580C]">
                        <BilingualText vi={`Huy hiệu · Cấp ${selectedReward.data.badgeLevel || 1}`} en={`Badge · Level ${selectedReward.data.badgeLevel || 1}`} />
                      </span>
                      <h3 className="text-lg font-extrabold text-[#253044] mt-1 leading-snug">
                        {badgeName(selectedReward.data, lang)}
                      </h3>
                    </div>
                  </div>

                  <div className="space-y-3 rounded-xl border border-[#E8E5DF] bg-[#FFFCF7] p-4 text-sm text-[#253044]">
                    <div>
                      <strong className="block text-xs uppercase text-[#64748B] mb-0.5">
                        <BilingualText vi="Mô tả & Điều kiện" en="Description & Condition" />
                      </strong>
                      <p className="text-sm leading-relaxed m-0">{badgeDescription(selectedReward.data, lang)}</p>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#E8E5DF] pt-2.5">
                      <span className="text-xs text-[#64748B]"><BilingualText vi="Điểm thưởng XP:" en="XP reward:" /></span>
                      <span className="font-bold text-[#EA580C]">+{selectedReward.data.xpReward || 0} XP</span>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#E8E5DF] pt-2.5">
                      <span className="text-xs text-[#64748B]"><BilingualText vi="Trạng thái:" en="Status:" /></span>
                      {selectedReward.data.isUnlocked || selectedReward.data.unlocked ? (
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-600">
                          <CheckCircle2 size={14} /> <BilingualText vi="Đã mở khóa" en="Earned" />
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-bold text-[#64748B]">
                          <Lock size={13} /> <BilingualText vi="Đang tiến hành" en="In progress" /> ({selectedReward.data.currentProgress || 0}/{selectedReward.data.conditionValue || 1})
                        </span>
                      )}
                    </div>

                    {selectedReward.data.unlockedAt && (
                      <div className="flex items-center justify-between border-t border-[#E8E5DF] pt-2.5">
                        <span className="text-xs text-[#64748B]"><BilingualText vi="Thời gian nhận:" en="Earned on:" /></span>
                        <span className="text-xs font-semibold text-[#475569]">
                          {formatUnlockedDate(selectedReward.data.unlockedAt, lang)}
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={closeModal}
                    className="achieve-modal-close-btn"
                  >
                    <BilingualText vi="Đóng" en="Close" />
                  </button>
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-3.5 mb-4 pr-8">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-orange-200 bg-[#FFF7E8] text-[#EA580C]">
                      <Medal size={32} />
                    </div>
                    <div className="min-w-0">
                      <span className="inline-block rounded-md bg-orange-50 border border-orange-200 px-2 py-0.5 text-[10px] font-bold uppercase text-[#EA580C]">
                        <BilingualText vi={`Huy chương Hạng ${selectedReward.data.tier}`} en={`${selectedReward.data.tierEn} tier medal`} />
                      </span>
                      <h3 className="text-lg font-extrabold text-[#253044] mt-1 leading-snug">
                        <BilingualText vi={selectedReward.data.titleVi} en={selectedReward.data.titleEn} />
                      </h3>
                    </div>
                  </div>

                  <div className="space-y-3 rounded-xl border border-[#E8E5DF] bg-[#FFFCF7] p-4 text-sm text-[#253044]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-[#64748B]"><BilingualText vi="Cấp độ XP yêu cầu:" en="Required XP level:" /></span>
                      <span className="font-bold"><BilingualText vi={`Cấp ${selectedReward.data.level}`} en={`Level ${selectedReward.data.level}`} /></span>
                    </div>
                    <div className="flex items-center justify-between border-t border-[#E8E5DF] pt-2.5">
                      <span className="text-xs text-[#64748B]"><BilingualText vi="Mức XP tối thiểu:" en="Minimum XP:" /></span>
                      <span className="font-bold text-[#EA580C]">{selectedReward.data.minXp} XP</span>
                    </div>
                    <div className="flex items-center justify-between border-t border-[#E8E5DF] pt-2.5">
                      <span className="text-xs text-[#64748B]"><BilingualText vi="Trạng thái của bạn:" en="Your status:" /></span>
                      {userLevel >= selectedReward.data.level ? (
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-600">
                          <CheckCircle2 size={14} /> <BilingualText vi="Đã đạt danh hiệu" en="Title earned" />
                        </span>
                      ) : (
                        <span className="font-bold text-[#64748B]">
                          <BilingualText vi={`Cần thêm ${Math.max(0, selectedReward.data.minXp - userXp)} XP`} en={`${Math.max(0, selectedReward.data.minXp - userXp)} XP to go`} />
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={closeModal}
                    className="achieve-modal-close-btn"
                  >
                    <BilingualText vi="Đóng" en="Close" />
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}

export default AchievementsPage;
