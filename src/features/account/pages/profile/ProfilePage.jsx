/**
 * Trang hồ sơ cá nhân: ảnh đại diện, thông tin, thống kê học tập, đổi mật khẩu.
 */
import { BilingualText, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { useEffect, useRef, useState } from 'react';
import { HolaSelect } from '@/shared/components/common/HolaSelect';
import { learnerService } from '@/features/learning/api/learnerService';
import { getDailyGoalOptions } from '@/features/account/utils/dailyGoalOptions';
import { learningPathService } from '@/features/learning/learning-path/api/learningPathService';
import { GOAL_OPTIONS, goalOption, normalizeGoals } from '@/features/learning/learning-path/constants/goalOptions';
import { useAuth } from '@/features/auth/context/AuthContext';
import { extractLearningPathLevel, normalizeCefrLevel } from '@/shared/utils/userLevel';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import {
  Camera,
  LoaderCircle,
  Upload,
  TrendingUp,
  Award,
  Flame,
  Zap,
  Clock,
  BookOpen,
  Languages,
  Target,
  GraduationCap,
  MapPin,
  Phone,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';

const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_SIZE = 5 * 1024 * 1024;

export function ProfilePage() {
  useTextLanguage();
  const { fetchProfile, updateCurrentUser } = useAuth();
  const avatarInputRef = useRef(null);
  const [profile, setProfile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [resolvedLevel, setResolvedLevel] = useState(null);
  // Learning goals live in the learning path preferences (same list as the Learning Path page).
  const [goals, setGoals] = useState([]);
  const [formGoals, setFormGoals] = useState([]);
  // Daily study goal (minutes): same values as Settings, also shown on the Learning Path.
  const [dailyMinutes, setDailyMinutes] = useState(null);
  const [formMinutes, setFormMinutes] = useState(15);
  const [form, setForm] = useState({});
  const [editing, setEditing] = useState(false);
  const [state, setState] = useState({ loading: true, error: '', message: '' });
  const [avatarPreview, setAvatarPreview] = useState('');
  const [avatarState, setAvatarState] = useState({ uploading: false, error: '' });

  useEffect(() => () => {
    if (avatarPreview.startsWith('blob:')) URL.revokeObjectURL(avatarPreview);
  }, [avatarPreview]);

  useEffect(() => {
    learnerService
      .getProfile()
      .then((p) => {
        setProfile(p);
        setForm(p);
        // Until the learning path answers, fall back to the single goal kept on the user.
        setGoals((current) => (current.length ? current : normalizeGoals(p?.learningGoal)));
        setDailyMinutes((current) => current ?? (Number(p?.dailyLearningGoalMinutes) || null));
      })
      .catch((e) => setState((s) => ({ ...s, error: e.message })))
      .finally(() => setState((s) => ({ ...s, loading: false })));

    learnerService
      .getProgressData()
      .then((data) => setProgress(data))
      .catch((err) => console.warn('Could not load progress data in profile:', err));

    learningPathService
      .me()
      .then((pathData) => {
        setResolvedLevel(extractLearningPathLevel(pathData));
        const stored = normalizeGoals(pathData?.preferences?.learningGoals);
        if (stored.length) setGoals(stored);
        const minutes = Number(pathData?.preferences?.dailyStudyMinutes);
        if (minutes) setDailyMinutes(minutes);
      })
      .catch(() => {});
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setState({ ...state, loading: true, error: '', message: '' });
    try {
      if (!formGoals.length) {
        setState({ loading: false, error: bilingualLabel('Hãy chọn ít nhất một mục tiêu học tập.', 'Please choose at least one learning goal.'), message: '' });
        return;
      }
      const { fullName, phoneNumber, country } = form;
      // Keep the single user goal (used by the AI tutor) in step with the first learning path goal.
      const learningGoal = formGoals[0];
      const r = await learnerService.updateProfile({ fullName, phoneNumber, country, learningGoal });
      const minutes = Number(formMinutes);
      const updatedPath = await learningPathService.updatePreferences({ learningGoals: formGoals, dailyStudyMinutes: minutes });
      // The dashboard's daily goal reads the user setting: keep both in step.
      await learnerService.updateDailyStudyMinutes(minutes);
      setDailyMinutes(Number(updatedPath?.preferences?.dailyStudyMinutes) || minutes);
      const p = r.result ?? { ...profile, fullName, phoneNumber, country, learningGoal };
      setProfile(p);
      const savedGoals = normalizeGoals(updatedPath?.preferences?.learningGoals);
      setGoals(savedGoals.length ? savedGoals : formGoals);
      setEditing(false);
      setState({ loading: false, error: '', message: r.message || bilingualLabel('Đã cập nhật hồ sơ thành công!', 'Profile updated successfully!') });
      fetchProfile();
    } catch (err) {
      setState({ loading: false, error: err.message, message: '' });
    }
  };

  const uploadAvatar = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!AVATAR_TYPES.includes(file.type)) {
      setAvatarState({ uploading: false, error: bilingualLabel('Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP.', 'Only JPEG, PNG, or WebP images are accepted.') });
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      setAvatarState({ uploading: false, error: bilingualLabel('Ảnh đại diện không được vượt quá 5MB.', 'Avatar image must not exceed 5MB.') });
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setAvatarPreview(previewUrl);
    setAvatarState({ uploading: true, error: '' });
    setState((current) => ({ ...current, error: '', message: '' }));
    try {
      const response = await learnerService.uploadAvatar(file);
      const updatedUser = response?.result ?? response;
      if (!updatedUser?.avatarUrl) throw new Error(response?.message || bilingualLabel('Máy chủ không trả về ảnh đại diện mới.', 'Server did not return a new avatar.'));
      setProfile((current) => ({ ...current, ...updatedUser }));
      setForm((current) => ({ ...current, ...updatedUser }));
      updateCurrentUser(updatedUser);
      setAvatarPreview('');
      setState((current) => ({ ...current, message: response?.message || bilingualLabel('Cập nhật ảnh đại diện thành công.', 'Avatar updated successfully.') }));
      toast.success(response?.message || bilingualLabel('Cập nhật ảnh đại diện thành công.', 'Avatar updated successfully.'));
    } catch (error) {
      setAvatarState({ uploading: false, error: error.message || bilingualLabel('Không thể tải ảnh đại diện lên.', 'Failed to upload avatar.') });
      return;
    }
    setAvatarState({ uploading: false, error: '' });
  };

  if (state.loading && !profile) {
    return <div className="account-empty"><BilingualText>{"Đang tải hồ sơ…"}</BilingualText></div>;
  }

  if (!profile) {
    return <div className="account-empty" role="alert"><BilingualText>{state.error}</BilingualText></div>;
  }

  const dailyGoalOptions = getDailyGoalOptions();

  return (
    <div className="account-page profile-page !w-full !max-w-[1560px] 2xl:!max-w-[1680px] px-4 sm:px-6 lg:px-8 xl:px-10 py-8 space-y-8">
      <div className="account-header profile-page-header">
        <span className="account-pill"><BilingualText>{"👤 Thông tin cá nhân"}</BilingualText></span>
        <h1 className="account-title"><BilingualText>{"Hồ sơ người học"}</BilingualText></h1>
        <p className="account-desc"><BilingualText>{"Quản lý thông tin tài khoản, mục tiêu học tập và cấp độ tiếng Việt của bạn."}</BilingualText></p>
      </div>

      {state.error && <div className="auth-message auth-message-error"><BilingualText>{state.error}</BilingualText></div>}
      {state.message && <div className="auth-message auth-message-success"><BilingualText>{state.message}</BilingualText></div>}

      {/* Hero Avatar & Identity Card */}
      <section className="profile-hero">
        <div className={`profile-avatar profile-avatar--editable ${avatarState.uploading ? 'is-uploading' : ''}`}>
            <ContentImage
              src={avatarPreview || profile.avatarUrl}
              alt={bilingualLabel(`Ảnh đại diện của ${profile.fullName || profile.username || 'học viên'}`, `Avatar of ${profile.fullName || profile.username || 'learner'}`)}
              fallback={profile.fullName?.[0]?.toUpperCase() || 'H'}
              style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
            />
            <input ref={avatarInputRef} className="profile-avatar-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadAvatar} disabled={avatarState.uploading} aria-label={bilingualLabel("Chọn ảnh đại diện", "Select profile avatar")} />
            <button type="button" className="profile-avatar-action" onClick={() => avatarInputRef.current?.click()} disabled={avatarState.uploading} aria-label={bilingualLabel("Thay đổi ảnh đại diện", "Change profile photo")}>
              {avatarState.uploading ? <LoaderCircle className="profile-avatar-spinner" size={19}/> : <Camera size={19}/>}
            </button>
        </div>
        <div className="profile-identity">
          <h2>{profile.fullName || profile.username}</h2>
          <p>{profile.email}</p>
          <div className="profile-identity-progress my-2">
            <Link
              to={ROUTES.PROGRESS}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF7E8] hover:bg-[#FFEECB] text-[#EA580C] text-xs font-bold border border-[#FDBA74]/50 transition-colors shadow-2xs"
            >
              <TrendingUp size={13} />
              <BilingualText
                vi={`Tiến trình: Cấp ${progress?.currentLevel ?? 1} · ${progress?.totalXp ?? profile?.totalXp ?? 0} XP · Chuỗi ${progress?.streakCount ?? profile?.streakCount ?? 0} ngày`}
                en={`Progress: Lv. ${progress?.currentLevel ?? 1} · ${progress?.totalXp ?? profile?.totalXp ?? 0} XP · ${progress?.streakCount ?? profile?.streakCount ?? 0}-Day Streak`}
              />
              <span className="text-[11px] opacity-75">→</span>
            </Link>
          </div>
          <button type="button" className="profile-upload-link" onClick={() => avatarInputRef.current?.click()} disabled={avatarState.uploading}><Upload size={14}/>{avatarState.uploading ? <BilingualText vi="Đang tải ảnh lên…" en="Uploading photo…" /> : <BilingualText vi="Đổi ảnh đại diện" en="Change photo" />}</button>
          <small><BilingualText>{"JPEG, PNG hoặc WebP · tối đa 5MB"}</BilingualText></small>
          {avatarState.error && <span className="profile-avatar-error" role="alert"><BilingualText>{avatarState.error}</BilingualText></span>}
        </div>
      </section>

            {/* Learning Progress Section right inside Profile page */}
      {progress && (
        <section className="p-6 rounded-2xl bg-gradient-to-br from-[#FFF7E8] via-[#FFFCF7] to-[#F7F0E3] border border-[#E8E5DF] shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E8E5DF]/70 pb-4">
            <div>
              <span className="text-xs font-bold text-[#EA580C] uppercase tracking-wider block">
                <BilingualText vi="Tiến trình học tập" en="Learning Progress" />
              </span>
              <h2 className="text-xl font-black text-[#253044] mt-0.5">
                <BilingualText
                  vi={`Cấp độ ${progress.currentLevel ?? 1}: ${progress.levelTitle || 'Tập Sự Khởi Đầu'}`}
                  en={`Level ${progress.currentLevel ?? 1}: ${progress.levelTitleEn || 'Novice Beginner'}`}
                />
              </h2>
            </div>
            <Link
              to={ROUTES.PROGRESS}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl !bg-white hover:!bg-[#FFF7E8] !text-[#EA580C] border-2 border-[#EA580C] font-bold text-xs shadow-xs transition-all active:!bg-white"
            >
              <TrendingUp size={14} />
              <BilingualText vi="Xem chi tiết tiến trình →" en="View Detailed Progress →" />
            </Link>
          </div>

          {/* KPIs Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[





              { labelVi: 'Cấp độ', labelEn: 'Level', valueVi: `Lv.${progress.currentLevel ?? 1}`, valueEn: `Lv.${progress.currentLevel ?? 1}`, icon: Award },
              { labelVi: 'Chuỗi học', labelEn: 'Streak', valueVi: `${progress.streakCount ?? 1} ngày`, valueEn: `${progress.streakCount ?? 1} days`, icon: Flame },
              { labelVi: 'Tổng XP', labelEn: 'Total XP', valueVi: `${progress.totalXp ?? 0} XP`, valueEn: `${progress.totalXp ?? 0} XP`, icon: Zap },
              { labelVi: 'Bài đã học', labelEn: 'Lessons', valueVi: `${progress.completedLessonsCount ?? 0} bài`, valueEn: `${progress.completedLessonsCount ?? 0} lessons`, icon: BookOpen },
              { labelVi: 'Từ đã thuộc', labelEn: 'Vocab', valueVi: `${progress.masteredWords ?? 0} từ`, valueEn: `${progress.masteredWords ?? 0} words`, icon: Languages },
              { labelVi: 'Thời gian', labelEn: 'Time', valueVi: `${progress.totalTimeMinutes ?? 0} phút`, valueEn: `${progress.totalTimeMinutes ?? 0} mins`, icon: Clock },
            ].map((kpi, idx) => {
              const Icon = kpi.icon;
              return (
                <div key={idx} className="p-3.5 rounded-xl bg-white border border-[#E8E5DF] shadow-2xs">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#64748B] mb-1">
                    <Icon size={13} className="text-[#EA580C]" />
                    <BilingualText vi={kpi.labelVi} en={kpi.labelEn} />
                  </div>
                  <strong className="text-base font-black text-[#253044] block">
                    <BilingualText vi={kpi.valueVi ?? kpi.value} en={kpi.valueEn ?? kpi.value} />
                  </strong>
                </div>
              );
            })}
          </div>

          {/* Progress Bar to Next Level */}
          <div className="p-4 rounded-xl bg-white border border-[#E8E5DF] shadow-2xs space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-[#253044]">
                <BilingualText
                  vi="Tiến độ nâng cấp độ tiếp theo"
                  en="Progress to next level"
                />
              </span>
              <span className="text-[#EA580C]">
                {progress.levelProgressPercent ?? 0}% ({progress.totalXp ?? 0}/{progress.nextLevelRequiredXp ?? 100} XP)
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#E8E5DF]/60 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-[#EA580C] rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(5, progress.levelProgressPercent ?? 10))}%` }}
              />
            </div>
          </div>
        </section>
      )}

      {/* Edit Form vs Display List */}
      {editing ? (
        <form className="account-panel account-form" onSubmit={save}>
          <label>
            <span><BilingualText>{"Họ và tên"}</BilingualText></span>
            <input
              type="text"
              value={form.fullName || ''}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              required
            />
          </label>

          <label>
            <span><BilingualText>{"Số điện thoại"}</BilingualText></span>
            <input
              type="tel"
              value={form.phoneNumber || ''}
              onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
              placeholder={bilingualLabel("VD: 0912345678", "e.g., 0912345678")}
            />
          </label>

          <label>
            <span><BilingualText>{"Quốc gia"}</BilingualText></span>
            <input
              type="text"
              value={form.country || ''}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              placeholder={bilingualLabel("VD: United States", "e.g., United States")}
            />
          </label>

          <div className="profile-goal-field profile-goal-field--goals" role="group" aria-label={bilingualLabel('Mục tiêu học tập', 'Learning goals')}>
            <span><BilingualText vi="Mục tiêu học tập (chọn các mục phù hợp)" en="Learning goals (select matching items)" /></span>
            <div className="profile-goal-chips">
              {GOAL_OPTIONS.map((g) => {
                const isSelected = formGoals.includes(g.id);
                return (
                  <button
                    type="button"
                    key={g.id}
                    aria-pressed={isSelected}
                    className={`profile-goal-chip secondary ${isSelected ? 'is-active' : ''}`}
                    onClick={() => setFormGoals((current) => (
                      current.includes(g.id) ? current.filter((id) => id !== g.id) : [...current, g.id]
                    ))}
                  >
                    <span className="profile-goal-chip__icon">{g.icon}</span>
                    <span className="profile-goal-chip__text"><BilingualText vi={g.labelVi} en={g.labelEn} /></span>
                    {isSelected && <Check size={14} className="profile-goal-chip__check" />}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="profile-minutes-field">
            <span><BilingualText vi="Thời gian học mỗi ngày" en="Daily study time" /></span>
            <HolaSelect
              value={formMinutes}
              onChange={(val) => setFormMinutes(Number(val))}
              options={dailyGoalOptions}
              fullWidth
              align="left"
              className="account-form-select"
              ariaLabel={bilingualLabel('Thời gian học mỗi ngày', 'Daily study time')}
            />
          </label>

          <div className="profile-form-actions">
            <button
              type="button"
              className="secondary profile-form-cancel"
              disabled={state.loading}
              onClick={() => {
                setForm(profile);
                setEditing(false);
              }}
            >
              <BilingualText vi="Hủy" en="Cancel" />
            </button>
            <button
              type="submit"
              disabled={state.loading}
              className="secondary profile-form-save"
            >
              <BilingualText>{state.loading ? 'Đang lưu…' : 'Lưu thay đổi hồ sơ'}</BilingualText>
            </button>
          </div>
        </form>
      ) : (
        <div className="profile-info-card">
          <div className="profile-info-header">
            <div>
              <h2 className="profile-info-title">
                <BilingualText vi="Thông tin học tập & tài khoản" en="Learning & Account Details" />
              </h2>
              <p className="profile-info-subtitle">
                <BilingualText
                  vi="Mục tiêu, cấp độ hiện tại và thông tin liên hệ của học viên"
                  en="Learning goals, current CEFR level, and contact details"
                />
              </p>
            </div>
            <button
              type="button"
              className="account-btn account-btn-outline"
              onClick={() => {
                setForm(profile);
                setFormGoals(goals);
                setFormMinutes(dailyMinutes || 15);
                setEditing(true);
              }}
            >
              <BilingualText vi="✏️ Chỉnh sửa" en="✏️ Edit Info" />
            </button>
          </div>

          <div className="profile-info-list">
            {/* Mục tiêu học tập */}
            <div className="profile-info-row">
              <div className="profile-info-label-group">
                <div className="profile-info-icon-box profile-info-icon--orange">
                  <Target size={18} />
                </div>
                <div className="profile-info-label-texts">
                  <span className="profile-info-label">
                    <BilingualText vi="Mục tiêu học tiếng Việt" en="Learning Goal" />
                  </span>
                  <small className="profile-info-hint">
                    <BilingualText vi="Định hướng bài học và lộ trình cá nhân" en="Curriculum orientation" />
                  </small>
                </div>
              </div>
              <div className="profile-info-value profile-goal-badges">
                {goals.length ? goals.map((id) => {
                  const g = goalOption(id);
                  return (
                    <span key={id} className="profile-pill-badge profile-pill-badge--orange">
                      <BilingualText vi={`${g.icon} ${g.labelVi}`} en={`${g.icon} ${g.labelEn}`} />
                    </span>
                  );
                }) : (
                  <span className="profile-pill-badge profile-pill-badge--neutral">
                    <BilingualText vi="Chưa cập nhật" en="Not set" />
                  </span>
                )}
              </div>
            </div>

            {/* Thời gian học mỗi ngày */}
            <div className="profile-info-row">
              <div className="profile-info-label-group">
                <div className="profile-info-icon-box profile-info-icon--orange">
                  <Clock size={18} />
                </div>
                <div className="profile-info-label-texts">
                  <span className="profile-info-label">
                    <BilingualText vi="Thời gian học mỗi ngày" en="Daily study time" />
                  </span>
                  <small className="profile-info-hint">
                    <BilingualText vi="Mục tiêu phút học hằng ngày" en="Your daily study goal" />
                  </small>
                </div>
              </div>
              <div className="profile-info-value">
                <span className={`profile-pill-badge ${dailyMinutes ? 'profile-pill-badge--orange' : 'profile-pill-badge--neutral'}`}>
                  <BilingualText
                    vi={dailyMinutes ? `${dailyMinutes} phút/ngày` : 'Chưa cập nhật'}
                    en={dailyMinutes ? `${dailyMinutes} min/day` : 'Not set'}
                  />
                </span>
              </div>
            </div>

            {/* Trình độ hiện tại */}
            <div className="profile-info-row">
              <div className="profile-info-label-group">
                <div className="profile-info-icon-box profile-info-icon--blue">
                  <GraduationCap size={18} />
                </div>
                <div className="profile-info-label-texts">
                  <span className="profile-info-label">
                    <BilingualText vi="Trình độ hiện tại" en="Current Level" />
                  </span>
                  <small className="profile-info-hint">
                    <BilingualText vi="Khung tham chiếu CEFR quốc tế" en="CEFR proficiency scale" />
                  </small>
                </div>
              </div>
              <div className="profile-info-value">
                <span className="profile-pill-badge profile-pill-badge--blue">
                  {(() => {
                    const effectiveLevel = resolvedLevel || normalizeCefrLevel(profile.targetLevel);
                    return (
                      <BilingualText
                        vi={effectiveLevel ? `Cấp độ ${effectiveLevel}` : 'Chưa xác định'}
                        en={effectiveLevel ? `Level ${effectiveLevel}` : 'Not determined'}
                      />
                    );
                  })()}
                </span>
              </div>
            </div>

            {/* Quốc gia */}
            <div className="profile-info-row">
              <div className="profile-info-label-group">
                <div className="profile-info-icon-box profile-info-icon--purple">
                  <MapPin size={18} />
                </div>
                <div className="profile-info-label-texts">
                  <span className="profile-info-label">
                    <BilingualText vi="Quốc gia" en="Country" />
                  </span>
                  <small className="profile-info-hint">
                    <BilingualText vi="Khu vực sinh sống" en="Residence region" />
                  </small>
                </div>
              </div>
              <div className="profile-info-value">
                {profile.country ? (
                  <span className="profile-info-text-bold">{profile.country}</span>
                ) : (
                  <span className="profile-info-text-muted">
                    <BilingualText vi="Chưa cập nhật" en="Not provided" />
                  </span>
                )}
              </div>
            </div>

            {/* Số điện thoại */}
            <div className="profile-info-row">
              <div className="profile-info-label-group">
                <div className="profile-info-icon-box profile-info-icon--amber">
                  <Phone size={18} />
                </div>
                <div className="profile-info-label-texts">
                  <span className="profile-info-label">
                    <BilingualText vi="Số điện thoại" en="Phone Number" />
                  </span>
                  <small className="profile-info-hint">
                    <BilingualText vi="Bảo mật tài khoản & xác minh OTP" en="Account security & OTP" />
                  </small>
                </div>
              </div>
              <div className="profile-info-value">
                {profile.phoneNumber ? (
                  <span className="profile-info-text-bold font-mono">{profile.phoneNumber}</span>
                ) : (
                  <span className="profile-info-text-muted">
                    <BilingualText vi="Chưa cập nhật" en="Not provided" />
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
