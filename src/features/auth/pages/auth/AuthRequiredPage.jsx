/**
 * Trang "cần đăng nhập": khi khách vào tính năng yêu cầu tài khoản, giới thiệu tính năng đó
 * và mời đăng nhập/đăng ký.
 */
import { useEffect, useMemo } from 'react';
import { Link, useLocation, useSearchParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  Compass,
  GraduationCap,
  Lock,
  LogIn,
  Palette,
} from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { BuffaloMascot, MascotSpeechBubble } from '@/shared/components/mascot';
import { BilingualText } from '@/shared/components/common/BilingualText';
import { ROUTES } from '@/constants/routes';
import { hasExistingAccount } from '@/utils/userState';
import './auth-required.css';

// Nội dung giới thiệu cho từng tính năng.
const FEATURE_CONFIGS = {
  'ai-tutor': {
    id: 'ai-tutor',
    badgeVi: 'AI Tutor · Luyện hội thoại',
    badgeEn: 'AI Tutor · Conversation Practice',
    titleVi: 'Luyện giao tiếp tiếng Việt cùng AI',
    titleEn: 'Practice Vietnamese conversations with AI',
    descVi: 'Thực hành hội thoại theo tình huống đời thực cùng Gia sư AI, nhận gợi ý cách diễn đạt tự nhiên và giải thích ngữ cảnh ngay trong phiên học.',
    descEn: 'Practice real-life Vietnamese conversations with the AI Tutor, get natural phrasing suggestions, and review contextual explanations.',
    mascotVariant: 'speaking',
    mascotBubbleVi: 'Đăng nhập để cùng Nghé luyện hội thoại tiếng Việt theo các tình huống quen thuộc hằng ngày nhé!',
    mascotBubbleEn: 'Sign in so Nghé can practice everyday Vietnamese conversations with you!',
    icon: Bot,
    highlights: [
      {
        vi: 'Thực hành đối thoại theo nhiều tình huống đời thực như gọi món, mua sắm và hỏi đường',
        en: 'Practice guided roleplay scenarios including dining, shopping, and asking directions',
      },
      {
        vi: 'Nhận gợi ý câu trả lời tự nhiên và giải thích từ vựng theo ngữ cảnh trò chuyện',
        en: 'Receive natural phrasing suggestions and contextual vocabulary explanations',
      },
      {
        vi: 'Lưu lại lịch sử phiên luyện tập để theo dõi sự tiến bộ trong tài khoản cá nhân',
        en: 'Save your conversation sessions to review progress inside your learner account',
      },
    ],
  },
  vocabulary: {
    id: 'vocabulary',
    badgeVi: 'Từ vựng · Sổ tay SRS',
    badgeEn: 'Vocabulary · SRS Notebook',
    titleVi: 'Mở rộng vốn từ tiếng Việt của bạn',
    titleEn: 'Build your Vietnamese vocabulary',
    descVi: 'Tra cứu từ vựng tiếng Việt kèm phát âm và ví dụ, lưu vào Sổ tay cá nhân và ôn tập đều đặn với Flashcard lặp lại ngắt quãng (SRS).',
    descEn: 'Browse Vietnamese vocabulary with audio and examples, save words to your personal notebook, and review regularly with SRS flashcards.',
    mascotVariant: 'teaching',
    mascotBubbleVi: 'Đăng nhập để Nghé lưu từ mới vào sổ tay và nhắc bạn ôn tập đúng nhịp mỗi ngày nhé!',
    mascotBubbleEn: 'Sign in so Nghé can save words to your notebook and schedule your regular reviews!',
    icon: BookOpen,
    highlights: [
      {
        vi: 'Tra cứu kho từ vựng phân loại theo trình độ CEFR A1–C2, từ loại và chủ đề',
        en: 'Explore vocabulary organized by CEFR A1–C2 levels, parts of speech, and topics',
      },
      {
        vi: 'Lưu từ nhanh vào Sổ tay cá nhân kèm ghi chú và câu ví dụ của riêng bạn',
        en: 'Save words quickly into your personal notebook with your own notes and examples',
      },
      {
        vi: 'Ôn tập bằng Flashcard theo lịch lặp lại ngắt quãng (SRS) dựa trên tiến độ học',
        en: 'Review with spaced-repetition (SRS) flashcards tailored to your practice history',
      },
    ],
  },
  explore: {
    id: 'explore',
    badgeVi: 'Khám phá Việt Nam · Điểm đến',
    badgeEn: 'Explore Vietnam · Destinations',
    titleVi: 'Khám phá Việt Nam qua ngôn ngữ',
    titleEn: 'Explore Vietnam through its language',
    descVi: 'Tự do chọn điểm đến để tìm hiểu văn hóa địa phương, từ vựng vùng miền và các mẫu câu giao tiếp gắn với đời sống Việt Nam.',
    descEn: 'Choose destinations freely to learn local culture, regional vocabulary, and practical phrases from everyday Vietnamese life.',
    mascotVariant: 'welcome',
    mascotBubbleVi: 'Bạn muốn ghé thăm vùng đất nào trước? Đăng nhập để cùng Nghé khám phá ngay nhé!',
    mascotBubbleEn: 'Which Vietnamese destination would you like to visit first? Sign in to explore with Nghé!',
    icon: Compass,
    highlights: [
      {
        vi: 'Tìm hiểu điểm đến, ẩm thực và nét văn hóa đặc trưng tại nhiều vùng miền Việt Nam',
        en: 'Discover destinations, local cuisine, and cultural highlights across Vietnam',
      },
      {
        vi: 'Tự do chọn địa điểm yêu thích mà không cần hoàn thành khóa học trước',
        en: 'Choose any destination freely without having to finish a course first',
      },
      {
        vi: 'Làm quen từ vựng địa phương và mẫu câu giao tiếp hữu ích khi đi du lịch',
        en: 'Learn regional vocabulary and practical phrases useful for real-life travel',
      },
    ],
  },
  culture: {
    id: 'culture',
    badgeVi: 'Văn hóa Việt Nam · Đời sống',
    badgeEn: 'Vietnamese Culture · Traditions',
    titleVi: 'Hiểu hơn về văn hóa Việt Nam',
    titleEn: 'Discover Vietnamese culture',
    descVi: 'Đọc các câu chuyện về phong tục, lễ hội truyền thống, ẩm thực và cách ứng xử giao tiếp hằng ngày của người Việt.',
    descEn: 'Read cultural stories about Vietnamese customs, traditional festivals, cuisine, and everyday social etiquette.',
    mascotVariant: 'happy',
    mascotBubbleVi: 'Mỗi từ tiếng Việt đều gắn với một câu chuyện văn hóa thú vị. Đăng nhập để cùng Nghé đọc tiếp nhé!',
    mascotBubbleEn: 'Every Vietnamese word carries a cultural story. Sign in to explore them with Nghé!',
    icon: Palette,
    highlights: [
      {
        vi: 'Các bài viết văn hóa về Tết, Trung Thu, ẩm thực và đời sống thường nhật',
        en: 'Curated cultural articles on Tết, Mid-Autumn Festival, cuisine, and daily life',
      },
      {
        vi: 'Hiểu ngữ cảnh sử dụng lời chúc, cách xưng hô và phép lịch sự trong tiếng Việt',
        en: 'Understand context behind greetings, forms of address, and polite expressions',
      },
      {
        vi: 'Kết nối trực tiếp kiến thức văn hóa với từ vựng và tình huống giao tiếp thực tế',
        en: 'Connect cultural insights directly with practical vocabulary and dialogues',
      },
    ],
  },
  courses: {
    id: 'courses',
    badgeVi: 'Khóa học · Lộ trình CEFR A1–C2',
    badgeEn: 'Courses · CEFR A1–C2 Curriculum',
    titleVi: 'Bắt đầu hành trình học tiếng Việt',
    titleEn: 'Start your Vietnamese learning journey',
    descVi: 'Theo học hệ thống bài học tiếng Việt theo khung CEFR từ A1 đến C2, kết hợp phát âm, từ vựng, ngữ cảnh văn hóa và bài kiểm tra.',
    descEn: 'Follow structured Vietnamese lessons aligned with CEFR levels A1 to C2, combining pronunciation, vocabulary, culture, and quizzes.',
    mascotVariant: 'teaching',
    mascotBubbleVi: 'Đăng nhập tài khoản để học trọn vẹn các khóa học và lưu lại tiến độ từng bài cùng Nghé nhé!',
    mascotBubbleEn: 'Sign in to study the full course catalog and save your progress across every lesson!',
    icon: GraduationCap,
    highlights: [
      {
        vi: 'Chương trình học tiếng Việt phân cấp rõ ràng theo khung tham chiếu CEFR A1–C2',
        en: 'Structured Vietnamese curriculum organized across CEFR levels A1–C2',
      },
      {
        vi: 'Lưu tiến độ từng bài học, hoạt động thực hành và lịch sử bài kiểm tra quiz',
        en: 'Save your lesson completion, practice activities, and quiz history automatically',
      },
      {
        vi: 'Kết hợp Sổ tay từ vựng và trợ lý AI ngay trong không gian học tập cá nhân',
        en: 'Use your personal vocabulary notebook and AI study support right inside lessons',
      },
    ],
  },
  learning: {
    id: 'learning',
    badgeVi: 'Lộ trình học · Cá nhân hóa',
    badgeEn: 'Learning Path · Personalized',
    titleVi: 'Xây dựng lộ trình học của riêng bạn',
    titleEn: 'Build your personal learning path',
    descVi: 'Theo dõi bài học hiện tại, duy trì thói quen luyện tập hằng ngày và tiến bộ từng bước theo mục tiêu tiếng Việt của bạn.',
    descEn: 'Track your active lessons, maintain a daily practice routine, and progress step by step toward your Vietnamese goals.',
    mascotVariant: 'encouraging',
    mascotBubbleVi: 'Đăng nhập để tiếp tục đúng bài học dang dở và giữ nhịp học tiếng Việt mỗi ngày nhé!',
    mascotBubbleEn: 'Sign in to pick up right where you left off and keep your daily Vietnamese rhythm!',
    icon: Compass,
    highlights: [
      {
        vi: 'Định hướng lộ trình học phù hợp với trình độ khởi đầu và mục tiêu cá nhân',
        en: 'Follow a guided path aligned with your starting level and learning goals',
      },
      {
        vi: 'Theo dõi số bài đã hoàn thành, điểm XP và chuỗi ngày học tập (Streak)',
        en: 'Track completed lessons, XP milestones, and your daily learning streak',
      },
      {
        vi: 'Đồng bộ dữ liệu học tập tự động trên tài khoản của bạn giữa các thiết bị',
        en: 'Sync your learning progress automatically across devices via your account',
      },
    ],
  },
  default: {
    id: 'default',
    badgeVi: 'Không gian học viên',
    badgeEn: 'Learner Access',
    titleVi: 'Đăng nhập để tiếp tục trên HolaVietnamese',
    titleEn: 'Sign in to continue on HolaVietnamese',
    descVi: 'Tính năng này dành cho tài khoản học viên để lưu tiến độ học tập, từ vựng cá nhân và các phiên thực hành của bạn.',
    descEn: 'This section is available for signed-in learners so your progress, saved vocabulary, and practice history stay synced.',
    mascotVariant: 'thinking',
    mascotBubbleVi: 'Bạn cần đăng nhập tài khoản để Nghé mở tính năng này và lưu tiến độ học tập cho bạn nhé!',
    mascotBubbleEn: 'Please sign in so Nghé can unlock this section and save your learning progress!',
    icon: Lock,
    highlights: [
      {
        vi: 'Đăng ký tài khoản miễn phí bằng email hoặc đăng nhập nhanh với Google',
        en: 'Create a free account with email or quick Google sign-in',
      },
      {
        vi: 'Lưu giữ tiến độ bài học, sổ tay từ vựng và kết quả ôn tập cá nhân',
        en: 'Keep your lesson progress, vocabulary notebook, and review history saved',
      },
      {
        vi: 'Truy cập đầy đủ không gian học tiếng Việt dành cho học viên',
        en: 'Access the full learner workspace on HolaVietnamese',
      },
    ],
  },
};

// Xác định tính năng nào dựa vào đường dẫn người dùng muốn vào.
export function detectFeatureKey(path = '') {
  const normalized = path.toLowerCase();
  if (normalized.includes('ai-tutor') || normalized.includes('ai-scenario') || normalized.includes('ai-roleplay')) {
    return 'ai-tutor';
  }
  if (normalized.includes('vocabulary') || normalized.includes('regional')) {
    return 'vocabulary';
  }
  if (normalized.includes('explore') || normalized.includes('destination')) {
    return 'explore';
  }
  if (normalized.includes('culture')) {
    return 'culture';
  }
  if (normalized.includes('course')) {
    return 'courses';
  }
  if (normalized.includes('edtech') || normalized.includes('dashboard') || normalized.includes('learning')) {
    return 'learning';
  }
  return 'default';
}

// Trang chính.
export function AuthRequiredPage({ forcedFeature, targetPath: propTargetPath }) {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const targetPath = useMemo(() => {
    if (propTargetPath) return propTargetPath;
    const fromParam = searchParams.get('from');
    if (fromParam) return fromParam;
    if (location.state?.from) return location.state.from;
    return location.pathname;
  }, [propTargetPath, searchParams, location]);

  const featureKey = useMemo(() => {
    if (forcedFeature && FEATURE_CONFIGS[forcedFeature]) return forcedFeature;
    const queryFeature = searchParams.get('feature');
    if (queryFeature && FEATURE_CONFIGS[queryFeature]) return queryFeature;
    return detectFeatureKey(targetPath);
  }, [forcedFeature, searchParams, targetPath]);

  const feature = FEATURE_CONFIGS[featureKey] || FEATURE_CONFIGS.default;
  const FeatureIcon = feature.icon;
  const isExistingUser = useMemo(() => hasExistingAccount(), []);

  useEffect(() => {
    if (isAuthenticated && targetPath && targetPath !== ROUTES.LOGIN_REQUIRED && targetPath !== ROUTES.AUTH_REQUIRED) {
      navigate(targetPath, { replace: true });
    }
  }, [isAuthenticated, targetPath, navigate]);

  if (isAuthenticated && targetPath && targetPath !== ROUTES.LOGIN_REQUIRED && targetPath !== ROUTES.AUTH_REQUIRED) {
    return null;
  }

  const registerFrom = targetPath.startsWith('/onboarding') ? '/onboarding/reason' : targetPath;

  return (
    <section className="auth-gate" aria-labelledby="auth-gate-title">
      <div className="auth-gate__card">
        <aside className="auth-gate__mascot-col" aria-label="Nghé mascot">
          <div className="auth-gate__mascot-wrap">
            <BuffaloMascot
              variant={feature.mascotVariant}
              size="large"
              animated={false}
              accessibilityLabel="Nghé mascot"
            />
          </div>
          <div className="auth-gate__bubble">
            <MascotSpeechBubble arrow="top">
              <BilingualText vi={feature.mascotBubbleVi} en={feature.mascotBubbleEn} />
            </MascotSpeechBubble>
          </div>
        </aside>

        <div className="auth-gate__content">
          <div className="auth-gate__badges">
            <span className="auth-gate__feature-badge">
              <FeatureIcon size={14} aria-hidden="true" />
              <BilingualText vi={feature.badgeVi} en={feature.badgeEn} />
            </span>
            <span className="auth-gate__lock-badge">
              <Lock size={12} aria-hidden="true" />
              <BilingualText vi="Cần tài khoản" en="Account required" />
            </span>
          </div>

          <h1 id="auth-gate-title" className="auth-gate__heading">
            <BilingualText vi={feature.titleVi} en={feature.titleEn} />
          </h1>

          <p className="auth-gate__desc">
            <BilingualText vi={feature.descVi} en={feature.descEn} />
          </p>

          <div className="auth-gate__benefits">
            <p className="auth-gate__benefits-title">
              <BilingualText
                vi="Nội dung mở khóa khi đăng nhập"
                en="What you unlock after signing in"
              />
            </p>
            <ul className="auth-gate__benefits-list">
              {feature.highlights.map((item, idx) => (
                <li key={idx}>
                  <CheckCircle2 size={16} className="auth-gate__benefits-icon" aria-hidden="true" />
                  <span>
                    <BilingualText vi={item.vi} en={item.en} />
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="auth-gate__actions">
            {isExistingUser ? (
              <>
                <Link
                  to={ROUTES.LOGIN}
                  state={{ from: targetPath }}
                  className="auth-gate__btn auth-gate__btn--primary"
                >
                  <LogIn size={17} aria-hidden="true" />
                  <BilingualText vi="Đăng nhập ngay" en="Sign in now" />
                </Link>
                <Link
                  to={ROUTES.REGISTER}
                  state={{ from: registerFrom }}
                  className="auth-gate__btn auth-gate__btn--secondary"
                >
                  <BilingualText vi="Tạo tài khoản mới" en="Create new account" />
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  to={ROUTES.REGISTER}
                  state={{ from: registerFrom }}
                  className="auth-gate__btn auth-gate__btn--primary"
                >
                  <BilingualText vi="Tạo tài khoản miễn phí" en="Create free account" />
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <Link
                  to={ROUTES.LOGIN}
                  state={{ from: targetPath }}
                  className="auth-gate__btn auth-gate__btn--secondary"
                >
                  <LogIn size={17} aria-hidden="true" />
                  <BilingualText vi="Tôi đã có tài khoản" en="Already have an account" />
                </Link>
              </>
            )}
          </div>

          <div className="auth-gate__footer">
            <div className="auth-gate__links">
              <Link to={ROUTES.TRIAL} className="auth-gate__link auth-gate__link--accent">
                <BilingualText vi="Trải nghiệm 2 khóa học thử miễn phí" en="Try 2 free A1 courses first" />
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
              <Link to="/" className="auth-gate__link">
                <ArrowLeft size={14} aria-hidden="true" />
                <BilingualText vi="Quay về Trang chủ" en="Back to Homepage" />
              </Link>
            </div>

            <div className="auth-gate__meta">
              <span><BilingualText vi="Đăng ký miễn phí" en="Free to register" /></span>
              <span aria-hidden="true">·</span>
              <span><BilingualText vi="Đồng bộ tiến độ" en="Synced progress" /></span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default AuthRequiredPage;
