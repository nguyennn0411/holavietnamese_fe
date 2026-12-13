import { BilingualText, useTextLanguage } from '@/shared/components/common/BilingualText';
import { lazy, Suspense } from 'react';
import { generatePath, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { RequireAuth } from '@/shared/components/common/RequireAuth';
import { RequireLearnerOnboarding } from '@/shared/components/common/RequireLearnerOnboarding';
import { RequireLearningPathOnboarding } from '@/shared/components/common/RequireLearningPathOnboarding';
import { BackOfficeRoute } from '@/shared/components/common/BackOfficeRoute';
import { ROUTES } from '@/constants/routes';

// Layouts
import { MainLayout } from '@/shared/layouts/MainLayout';
import { BackOfficeLayout } from '@/shared/layouts/BackOfficeLayout';
import { MaintenanceGuard } from '@/features/maintenance/components/MaintenanceGuard';

// Public & Auth Pages (Người 1)
const HomePage = lazy(() => import('@/features/home/pages/HomePage').then(module => ({ default: module.HomePage })));
const TermsOfServicePage = lazy(() => import('@/app/pages/LegalPages').then(module => ({ default: module.TermsOfServicePage })));
const PrivacyPolicyPage = lazy(() => import('@/app/pages/LegalPages').then(module => ({ default: module.PrivacyPolicyPage })));
const TrialCoursePage = lazy(() => import('@/features/learning/trial/pages/TrialCoursePage').then(module => ({ default: module.TrialCoursePage })));
const TrialCourseDetailPage = lazy(() => import('@/features/learning/trial/pages/TrialCourseDetailPage').then(module => ({ default: module.TrialCourseDetailPage })));
const TrialLessonPage = lazy(() => import('@/features/learning/trial/pages/TrialLessonPage').then(module => ({ default: module.TrialLessonPage })));
const TrialQuizPage = lazy(() => import('@/features/learning/trial/pages/TrialQuizPage').then(module => ({ default: module.TrialQuizPage })));
const LoginPage = lazy(() => import('@/features/auth/pages/auth/LoginPage').then(module => ({ default: module.LoginPage })));
const RegisterPage = lazy(() => import('@/features/auth/pages/auth/RegisterPage').then(module => ({ default: module.RegisterPage })));
import { AuthRequiredPage } from '@/features/auth/pages/auth/AuthRequiredPage';
const VerifyEmailPage = lazy(() => import('@/features/auth/pages/auth/VerifyEmailPage').then(module => ({ default: module.VerifyEmailPage })));
const ForgotPasswordPage = lazy(() => import('@/features/auth/pages/auth/ForgotPasswordPage').then(module => ({ default: module.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('@/features/auth/pages/auth/ResetPasswordPage').then(module => ({ default: module.ResetPasswordPage })));
const WelcomePage = lazy(() => import('@/features/onboarding/pages/OnboardingPages').then(module => ({ default: module.WelcomePage })));
const ReasonPage = lazy(() => import('@/features/onboarding/pages/OnboardingPages').then(module => ({ default: module.ReasonPage })));
const LevelPage = lazy(() => import('@/features/onboarding/pages/OnboardingPages').then(module => ({ default: module.LevelPage })));
const BenefitsPage = lazy(() => import('@/features/onboarding/pages/OnboardingPages').then(module => ({ default: module.BenefitsPage })));
const DailyGoalPage = lazy(() => import('@/features/onboarding/pages/OnboardingPages').then(module => ({ default: module.DailyGoalPage })));
const OnboardingLearningPathPage = lazy(() => import('@/features/onboarding/pages/OnboardingPages').then(module => ({ default: module.LearningPathPage })));
const FirstLessonPage = lazy(() => import('@/features/onboarding/pages/OnboardingPages').then(module => ({ default: module.FirstLessonPage })));
const PlacementTestPage = lazy(() => import('@/features/onboarding/pages/OnboardingPages').then(module => ({ default: module.PlacementTestPage })));
const CompletionPage = lazy(() => import('@/features/onboarding/pages/OnboardingPages').then(module => ({ default: module.CompletionPage })));
const NotFoundPage = lazy(() => import('@/app/pages/NotFoundPage').then(module => ({ default: module.NotFoundPage })));
const ForbiddenPage = lazy(() => import('@/app/pages/ForbiddenPage').then(module => ({ default: module.ForbiddenPage })));

// Learner Pages (Người 1)
const MyLearningPage = lazy(() => import('@/features/learning/overview/pages/MyLearningPage').then(module => ({ default: module.MyLearningPage })));
const ProfilePage = lazy(() => import('@/features/account/pages/profile/ProfilePage').then(module => ({ default: module.ProfilePage })));
const SettingsPage = lazy(() => import('@/features/account/pages/settings/SettingsPage').then(module => ({ default: module.SettingsPage })));
const LearningProgressPage = lazy(() => import('@/features/learning/progress/pages/LearningProgressPage').then(module => ({ default: module.LearningProgressPage })));
const AchievementsPage = lazy(() => import('@/features/learning/progress/pages/AchievementsPage').then(module => ({ default: module.AchievementsPage })));
const NotificationsPage = lazy(() => import('@/features/account/pages/notifications/NotificationsPage').then(module => ({ default: module.NotificationsPage })));

// EdTech Next-Gen Experience
const LearningPathPage = lazy(() => import('@/features/learning/learning-path/pages/LearningPathPage'));

// Courses & Vocabulary Pages (Người 2 & Người 3)
const CourseListPage = lazy(() => import('@/features/learning/course/pages/CourseListPage').then(module => ({ default: module.CourseListPage })));
const AlphabetPage = lazy(() => import('@/features/alphabet/AlphabetPage').then(module => ({ default: module.AlphabetPage })));
const CourseDetailPage = lazy(() => import('@/features/learning/course/pages/CourseDetailPage').then(module => ({ default: module.CourseDetailPage })));
const LessonLearningPage = lazy(() => import('@/features/learning/lesson/pages/LessonLearningPage').then(module => ({ default: module.LessonLearningPage })));
const ResumeCoursePage = lazy(() => import('@/features/learning/course/pages/ResumeCoursePage').then(module => ({ default: module.ResumeCoursePage })));
const VocabularyNotebookPage = lazy(() => import('@/features/vocabulary/pages/VocabularyNotebookPage').then(module => ({ default: module.VocabularyNotebookPage })));
const VocabularyCatalogPage = lazy(() => import('@/features/vocabulary/pages/VocabularyCatalogPage').then(module => ({ default: module.VocabularyCatalogPage })));
const VocabularyDetailPage = lazy(() => import('@/features/vocabulary/pages/VocabularyDetailPage').then(module => ({ default: module.VocabularyDetailPage })));
const RegionalVietnamesePage = lazy(() => import('@/features/explore/regional/pages/RegionalVietnamesePage').then(module => ({ default: module.RegionalVietnamesePage })));
const RegionalLanguageManagementPage = lazy(() => import('@/features/explore/regional/management/RegionalLanguageManagementPage').then(module => ({ default: module.RegionalLanguageManagementPage })));
const ContentImportPage = lazy(() => import('@/features/content-import/pages/ContentImportPage').then(module => ({ default: module.ContentImportPage })));
const ContentImportHistoryPage = lazy(() => import('@/features/content-import/pages/ContentImportHistoryPage').then(module => ({ default: module.ContentImportHistoryPage })));
// Văn hóa, AI Tutor & Roleplay Pages (Người 4)
const CultureExplorePage = lazy(() => import('@/features/culture/pages/culture/CultureExplorePage').then(module => ({ default: module.CultureExplorePage })));
const CultureDetailPage = lazy(() => import('@/features/culture/pages/culture/CultureDetailPage').then(module => ({ default: module.CultureDetailPage })));
const AiTutorPage = lazy(() => import('@/features/ai/pages/ai-tutor/AiTutorPage').then(module => ({ default: module.AiTutorPage })));
const ScenarioListPage = lazy(() => import('@/features/ai/pages/roleplay/ScenarioListPage').then(module => ({ default: module.ScenarioListPage })));
const ScenarioDetailPage = lazy(() => import('@/features/ai/pages/roleplay/ScenarioDetailPage').then(module => ({ default: module.ScenarioDetailPage })));
const RoleplaySessionPage = lazy(() => import('@/features/ai/pages/roleplay/RoleplaySessionPage').then(module => ({ default: module.RoleplaySessionPage })));
const RoleplayResultPage = lazy(() => import('@/features/ai/pages/roleplay/RoleplayResultPage').then(module => ({ default: module.RoleplayResultPage })));

// Admin Pages (Người 1)
const AdminDashboardPage = lazy(() => import('@/features/admin/pages/AdminDashboardPage').then(module => ({ default: module.AdminDashboardPage })));
const AdminUsersPage = lazy(() => import('@/features/admin/pages/AdminUsersPage').then(module => ({ default: module.AdminUsersPage })));
const AdminUserDetailPage = lazy(() => import('@/features/admin/pages/AdminUserDetailPage').then(module => ({ default: module.AdminUserDetailPage })));
const AdminRolesPage = lazy(() => import('@/features/admin/pages/AdminRolesPage').then(module => ({ default: module.AdminRolesPage })));
const AdminAchievementsPage = lazy(() => import('@/features/learning/admin/pages/AdminAchievementsPage').then(module => ({ default: module.AdminAchievementsPage })));
const AdminXpRulesPage = lazy(() => import('@/features/learning/admin/pages/AdminXpRulesPage').then(module => ({ default: module.AdminXpRulesPage })));
const AdminAuditLogsPage = lazy(() => import('@/features/admin/pages/AdminAuditLogsPage').then(module => ({ default: module.AdminAuditLogsPage })));
const AdminSettingsPage = lazy(() => import('@/features/admin/pages/AdminSettingsPage').then(module => ({ default: module.AdminSettingsPage })));
const AdminSiteContentPage = lazy(() => import('@/features/admin/pages/AdminSiteContentPage').then(module => ({ default: module.AdminSiteContentPage })));
const VocabularyManagementPage = lazy(() => import('@/features/vocabulary/management/VocabularyManagementPage').then(module => ({ default: module.VocabularyManagementPage })));
const DestinationsManagementPage = lazy(() => import('@/features/explore/management/DestinationsManagementPage').then(module => ({ default: module.DestinationsManagementPage })));
const DestinationManagementDetailPage = lazy(() => import('@/features/explore/management/DestinationManagementDetailPage').then(module => ({ default: module.DestinationManagementDetailPage })));
// Admin Pages (Người 4: Văn hóa & AI)
const CultureManagementListPage = lazy(() => import('@/features/culture/management/CultureManagementListPage').then(module => ({ default: module.CultureManagementListPage })));
const CultureManagementEditPage = lazy(() => import('@/features/culture/management/CultureManagementEditPage').then(module => ({ default: module.CultureManagementEditPage })));
const CultureCategoriesManagementPage = lazy(() => import('@/features/culture/management/CultureCategoriesManagementPage').then(module => ({ default: module.CultureCategoriesManagementPage })));
const AiScenariosManagementPage = lazy(() => import('@/features/ai/management/AiScenariosManagementPage').then(module => ({ default: module.AiScenariosManagementPage })));
const AiScenarioManagementBuilderPage = lazy(() => import('@/features/ai/management/AiScenarioManagementBuilderPage').then(module => ({ default: module.AiScenarioManagementBuilderPage })));

const AdminAiUsagePage = lazy(() => import('@/features/ai/admin/AdminAiUsagePage').then(module => ({ default: module.AdminAiUsagePage })));
const AdminAiReviewsPage = lazy(() => import('@/features/ai/admin/AdminAiReviewsPage').then(module => ({ default: module.AdminAiReviewsPage })));
const VocabularyReviewPage = lazy(() => import('@/features/vocabulary/pages/VocabularyReviewPage').then(module => ({ default: module.VocabularyReviewPage })));
const ExploreVietnamPage = lazy(() => import('@/features/explore/pages/ExplorePages').then(module => ({ default: module.ExploreVietnamPage })));
const DestinationDetailPage = lazy(() => import('@/features/explore/pages/ExplorePages').then(module => ({ default: module.DestinationDetailPage })));
const BlogHomePage = lazy(() => import('@/features/blog/pages/blog/BlogPages').then(module => ({ default: module.BlogHomePage })));
const BlogDetailPage = lazy(() => import('@/features/blog/pages/blog/BlogPages').then(module => ({ default: module.BlogDetailPage })));
const QuizPage = lazy(() => import('@/features/learning/quiz/pages/QuizPages').then(module => ({ default: module.QuizPage })));
const QuizAttemptPage = lazy(() => import('@/features/learning/quiz/pages/QuizPages').then(module => ({ default: module.QuizAttemptPage })));
const QuizResultPage = lazy(() => import('@/features/learning/quiz/pages/QuizPages').then(module => ({ default: module.QuizResultPage })));
const ContentManagementListPage = lazy(() => import('@/features/learning/management/pages/ContentManagementPages').then(module => ({ default: module.ContentManagementListPage })));
const CourseManagementBuilderPage = lazy(() => import('@/features/learning/management/pages/ContentManagementPages').then(module => ({ default: module.CourseManagementBuilderPage })));
const CourseManagementCreatePage = lazy(() => import('@/features/learning/management/components/CourseStudio').then(module => ({ default: module.CourseManagementCreatePage })));
const LessonManagementBuilderPage = lazy(() => import('@/features/learning/management/pages/ContentManagementPages').then(module => ({ default: module.LessonManagementBuilderPage })));
const CourseManagementPreviewPage = lazy(() => import('@/features/learning/management/pages/ContentManagementPages').then(module => ({ default: module.CourseManagementPreviewPage })));
const LessonManagementPreviewPage = lazy(() => import('@/features/learning/management/pages/ContentManagementPages').then(module => ({ default: module.LessonManagementPreviewPage })));
const QuestionBankManagementPage = lazy(() => import('@/features/learning/management/pages/QuizManagementPages').then(module => ({ default: module.QuestionBankManagementPage })));
const QuizManagementBuilderPage = lazy(() => import('@/features/learning/management/pages/QuizManagementPages').then(module => ({ default: module.QuizManagementBuilderPage })));
const QuizManagementPreviewPage = lazy(() => import('@/features/learning/management/pages/QuizManagementPages').then(module => ({ default: module.QuizManagementPreviewPage })));

function LegacyRouteRedirect({ to }) {
  const params = useParams();
  const location = useLocation();
  return <Navigate to={`${generatePath(to, params)}${location.search}${location.hash}`} replace />;
}

export function AppRouter() {
  useTextLanguage();
  return (
    <>
          <Suspense fallback={<div className="state loading-state" role="status"><span className="loading-spinner" aria-hidden="true"/><BilingualText>{"Đang tải trang…"}</BilingualText></div>}><MaintenanceGuard><Routes>
            {/* Standalone Fullscreen Auth Routes (Người 1) */}
            <Route path={ROUTES.LOGIN} element={<LoginPage />} />
            <Route path={ROUTES.REGISTER} element={<RegisterPage />} />
            <Route path={ROUTES.SIGNUP} element={<RegisterPage />} />
            <Route path={ROUTES.WELCOME} element={<WelcomePage />} />
            <Route element={<RequireAuth fallbackFeature="learning" />}>
              <Route element={<RequireLearnerOnboarding />}>
                <Route path={ROUTES.ONBOARDING} element={<Navigate to="/onboarding/reason" replace />} />
                <Route path="/onboarding/reason" element={<ReasonPage />} />
                <Route path="/onboarding/level" element={<LevelPage />} />
                <Route path="/onboarding/benefits" element={<BenefitsPage />} />
                <Route path="/onboarding/daily-goal" element={<DailyGoalPage />} />
                <Route path="/onboarding/learning-path" element={<OnboardingLearningPathPage />} />
                <Route path="/onboarding/first-lesson" element={<FirstLessonPage />} />
                <Route path="/onboarding/placement-test" element={<PlacementTestPage />} />
                <Route path="/onboarding/completed" element={<CompletionPage />} />
              </Route>
            </Route>
            <Route path={ROUTES.VERIFY_EMAIL} element={<VerifyEmailPage />} />
            <Route path={ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
            <Route path={ROUTES.RESET_PASSWORD} element={<ResetPasswordPage />} />
            <Route path="/forbidden" element={<ForbiddenPage />} />
            {/* Distraction-Free Fullscreen Interactive Lesson */}
            <Route path={ROUTES.EDTECH_LESSON} element={<Navigate to={ROUTES.EDTECH_DASHBOARD} replace />} />

            {/* Learner Main Layout */}
            <Route element={<MainLayout />}>
              <Route path={ROUTES.HOME} element={<HomePage />} />
              <Route path={ROUTES.TERMS_OF_SERVICE} element={<TermsOfServicePage />} />
              <Route path={ROUTES.PRIVACY_POLICY} element={<PrivacyPolicyPage />} />
              <Route path={ROUTES.TRIAL} element={<TrialCoursePage />} />
              <Route path={ROUTES.TRIAL_COURSE_DETAIL} element={<TrialCourseDetailPage />} />
              <Route path={ROUTES.TRIAL_LESSON} element={<TrialLessonPage />} />
              <Route path={ROUTES.TRIAL_QUIZ} element={<TrialQuizPage />} />

              <Route path={ROUTES.ALPHABET} element={<AlphabetPage />} />

              <Route path={ROUTES.BLOG} element={<BlogHomePage />} />
              <Route path={ROUTES.BLOG_DETAIL} element={<BlogDetailPage />} />
              <Route path={ROUTES.LOGIN_REQUIRED} element={<AuthRequiredPage />} />
              <Route path={ROUTES.AUTH_REQUIRED} element={<AuthRequiredPage />} />

              {/* Learning Path requires both authentication and a completed learner onboarding. */}
              <Route element={<RequireAuth fallbackFeature="learning" />}>
                <Route element={<RequireLearningPathOnboarding />}>
                  <Route path={ROUTES.LEARNING_PATH} element={<LearningPathPage />} />
                  <Route path={ROUTES.EDTECH_DASHBOARD} element={<Navigate to={ROUTES.LEARNING_PATH} replace />} />
                </Route>
              </Route>

              {/* Protected Features: Khóa học, AI Tutor, Từ vựng, Khám phá Việt Nam, Văn hóa & Học viên */}
              <Route element={<RequireAuth />}>
                <Route path={ROUTES.COURSES} element={<CourseListPage />} />
                <Route path={ROUTES.COURSE_DETAIL} element={<CourseDetailPage />} />
                <Route path={ROUTES.EDTECH_VOCABULARY} element={<Navigate to={ROUTES.VOCABULARY} replace />} />
                <Route path={ROUTES.MY_LEARNING} element={<MyLearningPage />} />
                <Route path={ROUTES.MY_COURSES} element={<Navigate to={ROUTES.MY_LEARNING} replace />} />
                <Route path={ROUTES.VOCABULARY} element={<VocabularyCatalogPage />} />
                <Route path={ROUTES.VOCABULARY_CATALOG_DETAIL} element={<VocabularyDetailPage />} />
                <Route element={<VocabularyNotebookPage />}>
                  <Route path={ROUTES.VOCABULARY_NOTEBOOK} element={null} />
                  <Route path={ROUTES.VOCABULARY_NOTEBOOK_DETAIL} element={null} />
                </Route>
                <Route path={ROUTES.VOCABULARY_REVIEW} element={<VocabularyReviewPage />} />
                <Route path={ROUTES.REGIONAL_VIETNAMESE} element={<RegionalVietnamesePage />} />
                <Route path={ROUTES.EXPLORE} element={<ExploreVietnamPage />} />
                <Route path={ROUTES.DESTINATION_DETAIL} element={<DestinationDetailPage />} />
                <Route path={ROUTES.EXPLORE_VIETNAM} element={<ExploreVietnamPage />} />
                <Route path={ROUTES.LEARNER_DESTINATION_DETAIL} element={<DestinationDetailPage />} />

                {/* Văn hóa & AI Tutor & Roleplay (Người 4) */}
                <Route path={ROUTES.CULTURE} element={<CultureExplorePage />} />
                <Route path={ROUTES.CULTURE_DETAIL} element={<CultureDetailPage />} />
                <Route path={ROUTES.AI_TUTOR} element={<AiTutorPage />} />
                <Route path={ROUTES.AI_SCENARIOS} element={<ScenarioListPage />} />
                <Route path={ROUTES.AI_SCENARIO_DETAIL} element={<ScenarioDetailPage />} />
                <Route path={ROUTES.AI_ROLEPLAY} element={<RoleplaySessionPage />} />
                <Route path={ROUTES.AI_SESSION_RESULT} element={<RoleplayResultPage />} />
                <Route path={ROUTES.AI_ROLEPLAY_SESSION} element={<RoleplayResultPage />} />
                <Route path="/ai/roleplay/sessions/:id" element={<RoleplayResultPage />} />
                <Route path="/ai/roleplay/sessions/:id/result" element={<RoleplayResultPage />} />
                <Route path="/ai/roleplay/:id" element={<RoleplaySessionPage />} />
                <Route path="/ai-sessions/:id" element={<RoleplayResultPage />} />

                {/* Protected Learner Routes */}
                <Route path={ROUTES.PROFILE} element={<ProfilePage />} />
                <Route path={ROUTES.SETTINGS} element={<SettingsPage />} />
                <Route path={ROUTES.PROGRESS} element={<LearningProgressPage />} />
                <Route path={ROUTES.ACHIEVEMENTS} element={<AchievementsPage />} />
                <Route path={ROUTES.NOTIFICATIONS} element={<NotificationsPage />} />
                <Route path={ROUTES.LEARN_RESUME} element={<ResumeCoursePage />} />
                <Route path={ROUTES.LEARN_LESSON} element={<LessonLearningPage />} />
                {/* Course Quizzes & Attempts */}
                <Route path={ROUTES.COURSE_LESSON_QUIZ_RESULT} element={<QuizResultPage />} />
                <Route path={ROUTES.COURSE_QUIZ_RESULT} element={<QuizResultPage />} />
                <Route path={ROUTES.COURSE_LESSON_QUIZ_ATTEMPT} element={<QuizAttemptPage />} />
                <Route path={ROUTES.COURSE_QUIZ_ATTEMPT} element={<QuizAttemptPage />} />
                <Route path={ROUTES.COURSE_LESSON_QUIZ} element={<QuizPage />} />
                <Route path={ROUTES.COURSE_QUIZ} element={<QuizPage />} />
                <Route path={ROUTES.QUIZ} element={<QuizPage />} />
                <Route path={ROUTES.QUIZ_ATTEMPT} element={<QuizAttemptPage />} />
                <Route path={ROUTES.QUIZ_RESULT} element={<QuizResultPage />} />
                {/* Backward-compatible aliases. New links must use the canonical plural resource paths above. */}
                <Route path="/learn/:courseId" element={<LegacyRouteRedirect to={ROUTES.LEARN_RESUME} />} />
                <Route path="/learn/:courseId/lesson/:lessonId" element={<LegacyRouteRedirect to={ROUTES.LEARN_LESSON} />} />
                <Route path="/courses/:courseId/lesson/:lessonId" element={<LegacyRouteRedirect to={ROUTES.LEARN_LESSON} />} />
                <Route path="/courses/:courseId/lesson/:lessonId/quizzes/:quizId" element={<LegacyRouteRedirect to={ROUTES.COURSE_LESSON_QUIZ} />} />
                <Route path="/courses/:courseId/lesson/:lessonId/quiz-attempts/:attemptId" element={<LegacyRouteRedirect to={ROUTES.COURSE_LESSON_QUIZ_ATTEMPT} />} />
                <Route path="/courses/:courseId/lesson/:lessonId/quiz-attempts/:attemptId/result" element={<LegacyRouteRedirect to={ROUTES.COURSE_LESSON_QUIZ_RESULT} />} />
                <Route path="/courses/:courseId/lesson/:lessonId/quiz/:quizId" element={<LegacyRouteRedirect to={ROUTES.COURSE_LESSON_QUIZ} />} />
                <Route path="/courses/:courseId/quiz/:quizId" element={<LegacyRouteRedirect to={ROUTES.COURSE_QUIZ} />} />
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* Admin Area (Người 1) */}
            <Route element={<BackOfficeRoute />}>
              <Route element={<BackOfficeLayout />}>
                <Route path={ROUTES.CONTENT_COURSES} element={<ContentManagementListPage kind="courses" />} />
                <Route path={ROUTES.CONTENT_COURSE_CREATE} element={<CourseManagementCreatePage />} />
                <Route path={ROUTES.CONTENT_COURSE_BUILDER} element={<CourseManagementBuilderPage />} />
                <Route path={ROUTES.CONTENT_COURSE_PREVIEW} element={<CourseManagementPreviewPage />} />
                <Route path={ROUTES.CONTENT_LESSONS} element={<ContentManagementListPage kind="lessons" />} />
                <Route path={ROUTES.CONTENT_LESSON_BUILDER} element={<LessonManagementBuilderPage />} />
                <Route path={ROUTES.CONTENT_LESSON_PREVIEW} element={<LessonManagementPreviewPage />} />
                <Route path={ROUTES.CONTENT_QUESTIONS} element={<QuestionBankManagementPage />} />
                <Route path={ROUTES.CONTENT_QUIZZES} element={<ContentManagementListPage kind="quizzes" />} />
                <Route path={ROUTES.CONTENT_QUIZ_BUILDER} element={<QuizManagementBuilderPage />} />
                <Route path={ROUTES.CONTENT_QUIZ_PREVIEW} element={<QuizManagementPreviewPage />} />
                <Route path={ROUTES.ADMIN_COURSES} element={<ContentManagementListPage kind="courses" />} />
                <Route path={ROUTES.ADMIN_COURSE_CREATE} element={<CourseManagementCreatePage />} />
                <Route path={ROUTES.ADMIN_COURSE_BUILDER} element={<CourseManagementBuilderPage />} />
                <Route path={ROUTES.ADMIN_COURSE_PREVIEW} element={<CourseManagementPreviewPage />} />
                <Route path={ROUTES.ADMIN_LESSONS} element={<ContentManagementListPage kind="lessons" />} />
                <Route path={ROUTES.ADMIN_LESSON_BUILDER} element={<LessonManagementBuilderPage />} />
                <Route path={ROUTES.ADMIN_LESSON_PREVIEW} element={<LessonManagementPreviewPage />} />
                <Route path={ROUTES.ADMIN_QUESTIONS} element={<QuestionBankManagementPage />} />
                <Route path={ROUTES.ADMIN_QUIZZES} element={<ContentManagementListPage kind="quizzes" />} />
                <Route path={ROUTES.ADMIN_QUIZ_BUILDER} element={<QuizManagementBuilderPage />} />
                <Route path={ROUTES.ADMIN_QUIZ_PREVIEW} element={<QuizManagementPreviewPage />} />
                <Route path={ROUTES.ADMIN_VOCABULARY} element={<VocabularyManagementPage />} />
                <Route path={ROUTES.ADMIN_REGIONAL_LANGUAGE} element={<RegionalLanguageManagementPage />} />
                <Route path="/admin/regional-language" element={<Navigate to={ROUTES.ADMIN_REGIONAL_LANGUAGE} replace />} />
                <Route path={ROUTES.ADMIN_IMPORT} element={<ContentImportPage />} />
                <Route path={ROUTES.ADMIN_IMPORT_HISTORY} element={<ContentImportHistoryPage />} />
                <Route path={ROUTES.ADMIN_DESTINATIONS} element={<DestinationsManagementPage />} />
                <Route path={ROUTES.ADMIN_DESTINATION_DETAIL} element={<DestinationManagementDetailPage />} />
                <Route path={ROUTES.CONTENT_VOCABULARY} element={<VocabularyManagementPage />} />
                <Route path={ROUTES.CONTENT_REGIONAL_LANGUAGE} element={<RegionalLanguageManagementPage />} />
                <Route path="/content/regional-language" element={<Navigate to={ROUTES.CONTENT_REGIONAL_LANGUAGE} replace />} />
                <Route path={ROUTES.CONTENT_IMPORT} element={<ContentImportPage />} />
                <Route path={ROUTES.CONTENT_IMPORT_HISTORY} element={<ContentImportHistoryPage />} />
                <Route path={ROUTES.CONTENT_DESTINATIONS} element={<DestinationsManagementPage />} />
                <Route path={ROUTES.CONTENT_DESTINATION_DETAIL} element={<DestinationManagementDetailPage />} />
                <Route path={ROUTES.ADMIN_JOURNEY} element={<Navigate to={ROUTES.ADMIN_DESTINATIONS} replace />} />
                <Route path={ROUTES.ADMIN} element={<AdminDashboardPage />} />
                <Route path={ROUTES.ADMIN_USERS} element={<AdminUsersPage />} />
                <Route path={ROUTES.ADMIN_USER_DETAIL} element={<AdminUserDetailPage />} />
                <Route path={ROUTES.ADMIN_ROLES} element={<AdminRolesPage />} />
                <Route path={ROUTES.ADMIN_ACHIEVEMENTS} element={<AdminAchievementsPage />} />
                <Route path={ROUTES.ADMIN_XP_RULES} element={<AdminXpRulesPage />} />
                <Route path={ROUTES.ADMIN_AUDIT_LOGS} element={<AdminAuditLogsPage />} />
                <Route path={ROUTES.ADMIN_SETTINGS} element={<AdminSettingsPage />} />
                <Route path={ROUTES.ADMIN_SITE_CONTENT} element={<AdminSiteContentPage />} />

                {/* Admin Văn hóa & AI (Người 4) */}
                <Route path={ROUTES.CONTENT_CULTURE} element={<CultureManagementListPage />} />
                <Route path={ROUTES.ADMIN_CULTURE} element={<CultureManagementListPage />} />
                <Route path={ROUTES.CONTENT_CULTURE_NEW} element={<CultureManagementEditPage />} />
                <Route path={ROUTES.ADMIN_CULTURE_NEW} element={<CultureManagementEditPage />} />
                <Route path={ROUTES.CONTENT_CULTURE_EDIT} element={<CultureManagementEditPage />} />
                <Route path={ROUTES.ADMIN_CULTURE_EDIT} element={<CultureManagementEditPage />} />
                <Route path={ROUTES.CONTENT_CULTURE_CATEGORIES} element={<CultureCategoriesManagementPage />} />
                <Route path={ROUTES.ADMIN_CULTURE_CATEGORIES} element={<CultureCategoriesManagementPage />} />
                <Route path={ROUTES.CONTENT_AI_SCENARIOS} element={<AiScenariosManagementPage />} />
                <Route path={ROUTES.CONTENT_AI_SCENARIO_NEW} element={<AiScenarioManagementBuilderPage />} />
                <Route path={ROUTES.CONTENT_AI_SCENARIO_BUILDER} element={<AiScenarioManagementBuilderPage />} />
                <Route path={ROUTES.ADMIN_AI_SCENARIOS} element={<AiScenariosManagementPage />} />
                <Route path={ROUTES.ADMIN_AI_SCENARIO_NEW} element={<AiScenarioManagementBuilderPage />} />
                <Route path={ROUTES.ADMIN_AI_SCENARIO_BUILDER} element={<AiScenarioManagementBuilderPage />} />
                <Route path={ROUTES.ADMIN_AI_SETTINGS} element={<Navigate to={ROUTES.ADMIN_AI_SCENARIOS} replace />} />

                <Route path={ROUTES.ADMIN_AI_USAGE} element={<AdminAiUsagePage />} />
                <Route path={ROUTES.ADMIN_AI_REVIEWS} element={<AdminAiReviewsPage />} />
              </Route>
            </Route>
          </Routes></MaintenanceGuard></Suspense>
    </>
  );
}

