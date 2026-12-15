/**
 * Trang cài đặt: ngôn ngữ, mục tiêu học mỗi ngày, âm thanh, thông báo, hướng dẫn thanh điệu…
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  Volume2,
  Square,
  Check,
  CheckCircle2,
  Sparkles,
  Clock,
  Languages,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Info,
  Settings2,
} from 'lucide-react';
import { BilingualText, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { PageHeader } from '@/shared/components/common/Ui';
import { EmailNotificationPreferencesCard } from '@/features/account/components/EmailNotificationPreferencesCard';
import '@/features/account/styles/account-redesign.css';
import { useAuth } from '@/features/auth/context/AuthContext';
import { HolaSelect } from '@/shared/components/common/HolaSelect';
import { learnerService } from '@/features/learning/api/learnerService';
import { getDailyGoalOptions } from '@/features/account/utils/dailyGoalOptions';
import { learningPathService } from '@/features/learning/learning-path/api/learningPathService';
import {
  DEFAULT_USER_SETTINGS,
  getStoredSettings,
  normalizeUserSettings,
  saveStoredSettings,
  playAudioSpeedSample,
  playToneSample,
  stopSpeechSample,
  sendTestNotification,
} from '@/features/account/services/userSettingsService';

// Nội dung hướng dẫn 6 thanh điệu tiếng Việt.
const VIETNAMESE_TONES_GUIDE = [
  {
    id: 'ngang',
    nameVi: 'Thanh Ngang (Không dấu)',
    nameEn: 'Level Tone (Flat)',
    sampleWord: 'ba',
    symbol: '—',
    pitch: 'Bình thường, cao độ đều',
    pitchEn: 'Mid level, steady pitch',
    mouthGuideVi: 'Miệng mở tự nhiên, lưỡi thả lỏng bằng phẳng, hơi thở đều đặn và không đổi cao độ.',
    mouthGuideEn: 'Open mouth naturally, tongue relaxed flat, steady breath without pitch variation.',
  },
  {
    id: 'huyen',
    nameVi: 'Thanh Huyền (Dấu \\)',
    nameEn: 'Falling Tone',
    sampleWord: 'bà',
    symbol: '\\',
    pitch: 'Trầm, hạ thấp dần',
    pitchEn: 'Low, gently falling',
    mouthGuideVi: 'Hạ nhẹ cằm, thả lỏng vòm họng, phát âm trầm và buông hơi trôi xuống êm dịu.',
    mouthGuideEn: 'Slightly lower chin, relax throat, pronounce in a low gentle descending pitch.',
  },
  {
    id: 'sac',
    nameVi: 'Thanh Sắc (Dấu /)',
    nameEn: 'Sharp Rising Tone',
    sampleWord: 'bá',
    symbol: '/',
    pitch: 'Vút cao, dứt khoát',
    pitchEn: 'Rising sharply, crisp',
    mouthGuideVi: 'Hơi căng cơ họng, nâng cao giọng nhanh từ trung bình lên cao, âm vang và dứt khoát.',
    mouthGuideEn: 'Tighten throat muscles slightly, pitch rises swiftly from mid to high, clear and crisp.',
  },
  {
    id: 'hoi',
    nameVi: 'Thanh Hỏi (Dấu ?)',
    nameEn: 'Dipping Tone',
    sampleWord: 'bả',
    symbol: '?',
    pitch: 'Hạ sâu rồi uốn nhẹ lên',
    pitchEn: 'Dips low, then curves up',
    mouthGuideVi: 'Bắt đầu ở mức thấp, hạ giọng sâu xuống rồi uốn cong ngược nhẹ lên như dấu hỏi.',
    mouthGuideEn: 'Start low, dip deeper into the vocal range, then curve slightly upward.',
  },
  {
    id: 'nga',
    nameVi: 'Thanh Ngã (Dấu ~)',
    nameEn: 'High Broken Tone',
    sampleWord: 'bã',
    symbol: '~',
    pitch: 'Cao, ngắt giữa chừng',
    pitchEn: 'High, broken in the middle',
    mouthGuideVi: 'Lên giọng cao, khép nắp thanh quản ngắt hơi đột ngột ở giữa rồi bung hơi ngân tiếp.',
    mouthGuideEn: 'High pitch, glottal stop breaks the airflow briefly in the middle before continuing.',
  },
  {
    id: 'nang',
    nameVi: 'Thanh Nặng (Dấu .)',
    nameEn: 'Heavy Drop Tone',
    sampleWord: 'bạ',
    symbol: '•',
    pitch: 'Rơi thẳng xuống đáy, cụt ngắn',
    pitchEn: 'Drops straight down, cut short',
    mouthGuideVi: 'Giọng tụt xuống thấp nhất, siết chặt thanh môn ngắt âm lập tức, dứt khoát và ngắn gọn.',
    mouthGuideEn: 'Pitch plunges directly to the bottom, glottis closes tightly to cut off the sound abruptly.',
  },
];

// Trang cài đặt.
export function SettingsPage() {
  const lang = useTextLanguage();
  const isVi = lang === 'vi';
  const { user } = useAuth();
  const [form, setForm] = useState(null);
  const [state, setState] = useState({ loading: true, saving: false, error: '', message: '' });
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsSyncError, setPrefsSyncError] = useState('');
  const [isPlayingAudioSample, setIsPlayingAudioSample] = useState(false);
  const [activeTonePlaying, setActiveTonePlaying] = useState(null);
  const [showToneGuide, setShowToneGuide] = useState(false);
  const [autoSavedTime, setAutoSavedTime] = useState(null);
  const [, setNotificationStatus] = useState(() => {
    return typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported';
  });

  const autoSaveTimerRef = useRef(null);
  // Last daily goal sent to the learning path, so other settings do not re-send it.
  const syncedMinutesRef = useRef(null);
  const committedFormRef = useRef(DEFAULT_USER_SETTINGS);
  const lastFailedFormRef = useRef(null);

  // Load remote settings cleanly per signed-in account (fallback to local only on offline error)
  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    setPrefsSyncError('');
    lastFailedFormRef.current = null;
    try {
      const remote = await learnerService.getSettings();
      const merged = normalizeUserSettings(remote);
      committedFormRef.current = merged;
      draftFormRef.current = merged;
      setForm(merged);
      saveStoredSettings(merged);
      syncedMinutesRef.current = Number(remote?.dailyLearningGoalMinutes) || null;
    } catch {
      const local = getStoredSettings();
      committedFormRef.current = local;
      draftFormRef.current = local;
      setForm(local);
    } finally {
      setState((s) => ({ ...s, loading: false }));
    }
  }, []);

  useEffect(() => {
    load();
    return () => {
      stopSpeechSample();
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [load, user?.id]);

  const draftFormRef = useRef(DEFAULT_USER_SETTINGS);

  // Save changes to backend and rollback/report cleanly when API fails
  const persistChanges = useCallback(async (nextForm, isManual = false) => {
    setSavingPrefs(true);
    setPrefsSyncError('');
    if (isManual) {
      setState((s) => ({ ...s, saving: true, error: '', message: '' }));
    }

    try {
      const response = await learnerService.updateSettings(nextForm);
      const saved = normalizeUserSettings(response?.result ?? response ?? nextForm);
      committedFormRef.current = saved;
      draftFormRef.current = saved;
      lastFailedFormRef.current = null;
      setForm(saved);
      saveStoredSettings(saved);

      // The Learning Path and Profile read the daily goal from the learning path preferences.
      const minutes = Number(saved.dailyLearningGoalMinutes);
      if (minutes && minutes !== syncedMinutesRef.current) {
        syncedMinutesRef.current = minutes;
        learningPathService.updatePreferences({ dailyStudyMinutes: minutes }).catch(() => {
          syncedMinutesRef.current = null;
        });
      }
      const now = new Date();
      const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setAutoSavedTime(timeStr);

      if (isManual) {
        setState((s) => ({
          ...s,
          saving: false,
          error: '',
          message: bilingualLabel('Đã lưu thiết lập thành công!', 'Settings saved!'),
        }));
      }
      toast.success(bilingualLabel('Đã lưu thiết lập thành công!', 'Settings saved!'));
    } catch (err) {
      const errorMsg = err?.response?.data?.message || err?.message || bilingualLabel('Lỗi mạng', 'Network error');
      const rolledBack = committedFormRef.current || getStoredSettings();
      draftFormRef.current = rolledBack;
      lastFailedFormRef.current = nextForm;
      setForm(rolledBack);
      saveStoredSettings(rolledBack);
      setPrefsSyncError(bilingualLabel('Không thể lưu lên máy chủ: ', 'Could not save to the server: ') + errorMsg);
      if (isManual) {
        setState((s) => ({
          ...s,
          saving: false,
          message: '',
          error: bilingualLabel('Không thể đồng bộ với máy chủ: ', 'Could not sync with the server: ') + errorMsg,
        }));
      }
      toast.error(bilingualLabel('Không thể lưu lên máy chủ: ', 'Could not save to the server: ') + errorMsg);
    } finally {
      setSavingPrefs(false);
    }
  }, []);

  // Handle setting updates with debounced server save; commit only after server confirms
  const updateField = (key, value) => {
    const base = draftFormRef.current || form || DEFAULT_USER_SETTINGS;
    const updated = { ...base, [key]: value };
    draftFormRef.current = updated;
    setForm(updated);
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      persistChanges(updated, false);
    }, 300);
  };

  const handleRetrySync = () => {
    if (lastFailedFormRef.current) {
      persistChanges(lastFailedFormRef.current, false);
    } else {
      load();
    }
  };

  const toggleField = (key) => {
    updateField(key, !form[key]);
  };

  // Play speed sample audio
  const handleTestAudioSpeed = () => {
    if (isPlayingAudioSample) {
      stopSpeechSample();
      setIsPlayingAudioSample(false);
      return;
    }

    setIsPlayingAudioSample(true);
    const text = `Xin chào! Bạn đang nghe ở tốc độ ${form.audioSpeed || 1}x trên HolaVietnamese.`;
    playAudioSpeedSample(form.audioSpeed || 1, text, () => {
      setIsPlayingAudioSample(false);
    });
  };

  // Play tone sample audio
  const handlePlayToneSample = (tone) => {
    if (activeTonePlaying === tone.id) {
      stopSpeechSample();
      setActiveTonePlaying(null);
      return;
    }

    setActiveTonePlaying(tone.id);
    playToneSample(tone.sampleWord, form.audioSpeed || 1, () => {
      setActiveTonePlaying(null);
    });
  };

  // Test streak notification
  const handleTestNotification = async () => {
    const result = await sendTestNotification();
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotificationStatus(Notification.permission);
    }

    if (result.success) {
      toast.success(result.message, {
        description: bilingualLabel('Nhắc nhở học bài trước 21h hàng ngày để bảo vệ chuỗi Streak!', 'A daily reminder before 9:00 PM to protect your streak!'),
      });
    } else {
      toast.info(result.message, {
        description: bilingualLabel('Bạn vẫn sẽ nhận được thông báo biểu tượng chuông trong ứng dụng.', 'You will still get notifications in the in-app bell.'),
      });
    }
  };

  const handleManualSave = (e) => {
    e.preventDefault();
    persistChanges(form, true);
  };

  if (!form) {
    return (
      <div className="account-empty">
        {state.error || <BilingualText vi="Đang tải cài đặt…" en="Loading settings…" />}
      </div>
    );
  }

  const dailyMinutes = form.dailyLearningGoalMinutes || 15;
  const weeklyHours = ((dailyMinutes * 7) / 60).toFixed(1);

  const audioSpeedOptions = [
    {
      value: 0.75,
      label: bilingualLabel("0.75× Chậm rãi (Dễ nghe)", "0.75× Slow (Easy)"),
      sublabel: bilingualLabel("Dễ nghe cho người mới bắt đầu", "Clear and easy for beginners"),
      badge: "0.75×",
    },
    {
      value: 0.85,
      label: bilingualLabel("0.85× Hơi chậm (Rõ thanh)", "0.85× Moderate (Clear)"),
      sublabel: bilingualLabel("Nghe rõ từng thanh điệu tiếng Việt", "Distinct tones and inflections"),
      badge: "0.85×",
    },
    {
      value: 1,
      label: bilingualLabel("1.0× Bình thường (Chuẩn)", "1.0× Normal (Standard)"),
      sublabel: bilingualLabel("Tốc độ chuẩn trong giao tiếp", "Native natural speaking pace"),
      badge: "1.0×",
    },
    {
      value: 1.25,
      label: bilingualLabel("1.25× Nhanh tự nhiên", "1.25× Fast (Conversational)"),
      sublabel: bilingualLabel("Luyện phản xạ nghe nâng cao", "Advanced listening reflexes"),
      badge: "1.25×",
    },
  ];

  const dailyGoalOptions = getDailyGoalOptions();

  return (
    <section className="account-page settings-page mx-auto w-full max-w-none px-0 py-6 sm:py-8 space-y-6 sm:space-y-8">
      <div className="settings-hero">
        <PageHeader
          eyebrow={<BilingualText vi="Tùy chỉnh học tập" en="Learning Preferences" />}
          title={<BilingualText vi="Cài đặt học tập" en="Learning Settings" />}
          description={
            <BilingualText
              vi="Điều chỉnh mục tiêu, tốc độ phát âm, hỗ trợ học tập và tùy chọn thông báo theo thói quen của bạn."
              en="Customize your daily goals, audio speed, study assistance, and notification preferences around your routine."
            />
          }
        />
        <div className="settings-hero__mark" aria-hidden="true">
          <Settings2 size={34} strokeWidth={1.8} />
        </div>
      </div>

      {state.error && (
        <div className="auth-message auth-message-error">
          <BilingualText>{state.error}</BilingualText>
        </div>
      )}
      {state.message && (
        <div className="auth-message auth-message-success">
          <BilingualText>{state.message}</BilingualText>
        </div>
      )}

      <form className="settings-sections" onSubmit={handleManualSave}>
        {/* ========================================================
            SECTION 1: TRẢI NGHIỆM HỌC TẬP (LEARNING EXPERIENCE)
            ======================================================== */}
        <section className="settings-section-card">
          <header className="settings-section-head">
            <div className="settings-section-head__title">
              <span className="settings-section-icon">
                <BookOpen size={18} />
              </span>
              <div>
                <h2>
                  <BilingualText vi="Trải nghiệm học tập" en="Learning Experience" />
                </h2>
                <p>
                  <BilingualText
                    vi="Thiết lập nhịp học hằng ngày, âm thanh mẫu và công cụ hỗ trợ trong bài học."
                    en="Configure your daily study target, audio playback speed, and in-lesson learning aids."
                  />
                </p>
              </div>
            </div>
            {savingPrefs && (
              <span className="settings-sync-pill">
                <BilingualText vi="Đang lưu…" en="Saving…" />
              </span>
            )}
          </header>

          <div className="settings-rows">
            {/* 1. Daily Learning Goal */}
            <div className="settings-row-block">
              <div className="settings-row">
                <div className="settings-row__meta">
                  <span className="settings-row__icon">
                    <Clock size={16} />
                  </span>
                  <div className="settings-row__copy">
                    <strong className="settings-row__title">
                      <BilingualText vi="Mục tiêu thời gian mỗi ngày" en="Daily Learning Goal" />
                    </strong>
                    <p className="settings-row__desc">
                      <BilingualText
                        vi="Thời lượng học kỳ vọng để theo dõi tiến độ và hiệu chỉnh nhiệm vụ hằng ngày."
                        en="Target daily study duration for progress tracking and daily reminders."
                      />
                    </p>
                  </div>
                </div>
                <div className="settings-row__control settings-row__control--select">
                  <HolaSelect
                    value={form.dailyLearningGoalMinutes || 15}
                    onChange={(val) => updateField('dailyLearningGoalMinutes', Number(val))}
                    options={dailyGoalOptions}
                    ariaLabel={bilingualLabel("Mục tiêu thời gian mỗi ngày", "Daily Learning Goal")}
                    minWidth="min(260px, 100%)"
                    align="right"
                  />
                </div>
              </div>

              <div className="settings-inline-preview">
                <div className="settings-inline-preview__row">
                  <span className="settings-inline-preview__title">
                    <BilingualText
                      vi={`Kế hoạch tuần: ~${weeklyHours} giờ học (${dailyMinutes * 7} phút)`}
                      en={`Weekly target: ~${weeklyHours} hrs (${dailyMinutes * 7} mins)`}
                    />
                  </span>
                  <span className="settings-badge-soft">
                    {dailyMinutes <= 15
                      ? (isVi ? 'Khuyên dùng cho người bận rộn' : 'Recommended for busy learners')
                      : (isVi ? 'Lộ trình bứt phá nhanh' : 'Fast-track plan')}
                  </span>
                </div>
                <p className="settings-inline-preview__note">
                  <BilingualText
                    vi={`Hệ thống sẽ nhắc nhở và tối ưu các nhiệm vụ hàng ngày theo hạn mức ${dailyMinutes} phút này.`}
                    en={`Daily quests and reminder notifications will calibrate to your ${dailyMinutes}-minute daily quota.`}
                  />
                </p>
              </div>
            </div>

            {/* 2. Audio Speed + Playback Preview */}
            <div className="settings-row-block">
              <div className="settings-row">
                <div className="settings-row__meta">
                  <span className="settings-row__icon">
                    <Volume2 size={16} />
                  </span>
                  <div className="settings-row__copy">
                    <strong className="settings-row__title">
                      <BilingualText vi="Tốc độ phát âm" en="Audio Playback Speed" />
                    </strong>
                    <p className="settings-row__desc">
                      <BilingualText
                        vi="Điều chỉnh tốc độ đọc mẫu cho hội thoại bài học, bảng chữ cái và sổ từ vựng."
                        en="Adjust playback speed for lesson dialogues, alphabet chart, and vocabulary."
                      />
                    </p>
                  </div>
                </div>
                <div className="settings-row__control settings-row__control--select">
                  <HolaSelect
                    value={form.audioSpeed || 1}
                    onChange={(val) => updateField('audioSpeed', Number(val))}
                    options={audioSpeedOptions}
                    ariaLabel={bilingualLabel("Tốc độ phát âm", "Audio Speed")}
                    minWidth="min(260px, 100%)"
                    align="right"
                  />
                </div>
              </div>

              <div className="settings-inline-bar">
                <span className="settings-inline-bar__note">
                  <BilingualText
                    vi={`Tốc độ hiện tại: ${form.audioSpeed || 1}× · Áp dụng đồng bộ trên toàn bộ bài học.`}
                    en={`Current speed: ${form.audioSpeed || 1}× · Applied across all learning audio.`}
                  />
                </span>
                <button
                  type="button"
                  className={`settings-pill-btn ${isPlayingAudioSample ? 'active-pulse primary' : ''}`}
                  onClick={handleTestAudioSpeed}
                  title={bilingualLabel("Bấm để nghe thử tốc độ này", "Play a sample at this speed")}
                >
                  {isPlayingAudioSample ? <Square size={13} /> : <Volume2 size={13} />}
                  <span>
                    {isPlayingAudioSample
                      ? (isVi ? 'Dừng đọc' : 'Stop')
                      : `${isVi ? 'Nghe thử' : 'Play sample'} (${form.audioSpeed || 1}×)`}
                  </span>
                </button>
              </div>
            </div>

            {/* 3. Pronunciation & Mouth Shape Hints */}
            <div className="settings-row-block">
              <div className="settings-row">
                <div className="settings-row__meta">
                  <span className="settings-row__icon">
                    <Sparkles size={16} />
                  </span>
                  <div className="settings-row__copy">
                    <strong className="settings-row__title">
                      <BilingualText vi="Gợi ý phát âm & khẩu hình" en="Pronunciation & Mouth Shape Hints" />
                    </strong>
                    <p className="settings-row__desc">
                      <BilingualText
                        vi="Hiển thị mẹo đặt lưỡi và lấy hơi cho 6 thanh điệu tiếng Việt trong bài học."
                        en="Show tongue placement and breath tips for the 6 Vietnamese tones during lessons."
                      />
                    </p>
                  </div>
                </div>
                <div className="settings-row__control">
                  <label className="hola-switch" aria-label={bilingualLabel("Bật gợi ý phát âm & khẩu hình", "Toggle pronunciation & mouth shape hints")}>
                    <input
                      type="checkbox"
                      checked={!!form.pronunciationHintsEnabled}
                      onChange={() => toggleField('pronunciationHintsEnabled')}
                    />
                    <span className="hola-switch-track">
                      <span className="hola-switch-thumb" />
                    </span>
                  </label>
                </div>
              </div>

              <div className="settings-inline-bar">
                <span className={`settings-status-tag ${form.pronunciationHintsEnabled ? 'is-on' : 'is-off'}`}>
                  {form.pronunciationHintsEnabled ? (
                    <>
                      <Check size={13} />
                      <BilingualText vi="Đang bật: Hiện mẹo đặt lưỡi và khẩu hình" en="Active: Showing tongue & breath tips" />
                    </>
                  ) : (
                    <BilingualText vi="Đang tắt: Ẩn mẹo gợi ý khẩu hình" en="Inactive: Pronunciation tips hidden" />
                  )}
                </span>

                <button
                  type="button"
                  className="settings-pill-btn"
                  onClick={() => setShowToneGuide((v) => !v)}
                  aria-expanded={showToneGuide}
                >
                  <BookOpen size={13} />
                  <span>
                    {showToneGuide
                      ? (isVi ? 'Thu gọn cẩm nang' : 'Hide tone guide')
                      : (isVi ? 'Xem cẩm nang 6 thanh điệu' : 'View the 6-tone guide')}
                  </span>
                  {showToneGuide ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </button>
              </div>

              {showToneGuide && (
                <div className="settings-tones-wrap">
                  <div className="settings-tones-intro">
                    <Info size={14} />
                    <BilingualText
                      vi="Hướng dẫn vị trí đặt lưỡi & khẩu hình 6 thanh điệu tiếng Việt (bấm để nghe âm mẫu):"
                      en="Guide to tongue placement & mouth shape for the 6 Vietnamese tones (click to listen):"
                    />
                  </div>

                  <div className="settings-tones-grid">
                    {VIETNAMESE_TONES_GUIDE.map((tone) => (
                      <div key={tone.id} className="settings-tone-item">
                        <div className="settings-tone-head">
                          <span className="settings-tone-name">
                            <BilingualText vi={tone.nameVi} en={tone.nameEn} />
                          </span>
                          <span className="settings-tone-symbol">{tone.symbol}</span>
                        </div>
                        <div className="settings-tone-pitch">{isVi ? tone.pitch : tone.pitchEn}</div>
                        <p className="settings-tone-guide m-0">
                          <BilingualText vi={tone.mouthGuideVi} en={tone.mouthGuideEn} />
                        </p>
                        <div className="pt-1 mt-auto">
                          <button
                            type="button"
                            className="settings-pill-btn settings-tone-play-btn"
                            onClick={() => handlePlayToneSample(tone)}
                          >
                            <Volume2 size={12} />
                            <span>
                              {activeTonePlaying === tone.id
                                ? (isVi ? 'Đang phát...' : 'Playing...')
                                : `${isVi ? 'Nghe mẫu' : 'Listen'}: “${tone.sampleWord}”`}
                            </span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 4. Bilingual Auto-Translate */}
            <div className="settings-row-block">
              <div className="settings-row">
                <div className="settings-row__meta">
                  <span className="settings-row__icon">
                    <Languages size={16} />
                  </span>
                  <div className="settings-row__copy">
                    <strong className="settings-row__title">
                      <BilingualText vi="Tự động dịch nghĩa song ngữ" en="Bilingual Auto-Translate" />
                    </strong>
                    <p className="settings-row__desc">
                      <BilingualText
                        vi="Hiển thị nghĩa tiếng Anh bên dưới các cụm từ mới trong hội thoại và bài tập."
                        en="Show English translations underneath new Vietnamese phrases in dialogues and exercises."
                      />
                    </p>
                  </div>
                </div>
                <div className="settings-row__control">
                  <label className="hola-switch" aria-label={bilingualLabel("Bật tự động dịch nghĩa song ngữ", "Toggle bilingual auto-translate")}>
                    <input
                      type="checkbox"
                      checked={!!form.autoTranslateEnabled}
                      onChange={() => toggleField('autoTranslateEnabled')}
                    />
                    <span className="hola-switch-track">
                      <span className="hola-switch-thumb" />
                    </span>
                  </label>
                </div>
              </div>

              <div className="settings-inline-preview">
                <div className="settings-inline-preview__row">
                  <span className={`settings-status-tag ${form.autoTranslateEnabled ? 'is-on' : 'is-immersion'}`}>
                    {form.autoTranslateEnabled ? (
                      <>
                        <Check size={13} />
                        <BilingualText vi="Chế độ Song ngữ Việt - Anh (Khuyên dùng)" en="Bilingual Mode (Recommended)" />
                      </>
                    ) : (
                      <>
                        <Sparkles size={13} />
                        <BilingualText vi="Chế độ Đắm chìm tiếng Việt (Immersion)" en="Immersion Mode (Vietnamese only)" />
                      </>
                    )}
                  </span>
                  <span className="settings-inline-preview__label">
                    <BilingualText vi="Minh họa trực tiếp" en="Live preview" />
                  </span>
                </div>

                <div className="settings-translation-sample">
                  <div className="settings-translation-sample__vi">“Hôm nay thời tiết ở Hà Nội rất đẹp.”</div>
                  {form.autoTranslateEnabled ? (
                    <div className="settings-translation-sample__en">
                      Today the weather in Hanoi is very beautiful.
                    </div>
                  ) : (
                    <div className="settings-translation-sample__muted">
                      <BilingualText
                        vi="(Bản dịch tiếng Anh đang được ẩn để bạn luyện phản xạ hiểu tiếng Việt trực tiếp)"
                        en="(The English translation is hidden so you practice understanding Vietnamese directly)"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================
            SECTION 2: TÙY CHỌN THÔNG BÁO & EMAIL
            ======================================================== */}
        <EmailNotificationPreferencesCard
          form={form}
          userRole={user?.role}
          pending={savingPrefs}
          syncError={prefsSyncError}
          onToggle={toggleField}
          onRetrySync={handleRetrySync}
          onTestNotification={handleTestNotification}
        />

        {/* ========================================================
            FOOTER: AUTO-SAVE STATUS & MANUAL SAVE BUTTON
            ======================================================== */}
        <div className="settings-actions-bar">
          <div className="settings-auto-status">
            {autoSavedTime ? (
              <>
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <span>
                  <BilingualText
                    vi={`Đã tự động lưu thiết lập lúc ${autoSavedTime}`}
                    en={`Settings auto-saved at ${autoSavedTime}`}
                  />
                </span>
              </>
            ) : (
              <span className="settings-auto-status__muted">
                <BilingualText
                  vi="Mọi thay đổi được tự động đồng bộ ngay khi bạn chỉnh sửa."
                  en="All changes are automatically synced as you configure them."
                />
              </span>
            )}
          </div>

          <button type="submit" disabled={state.saving} className="settings-pill-btn primary">
            <Check size={15} />
            <BilingualText vi={state.saving ? 'Đang lưu…' : 'Lưu tất cả cài đặt'} en={state.saving ? 'Saving…' : 'Save all settings'} />
          </button>
        </div>
      </form>
    </section>
  );
}
