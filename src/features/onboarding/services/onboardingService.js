/** Persist a completed onboarding result; browser storage is only a draft cache. */
import { learnerService } from '@/features/learning/api/learnerService';
import { learningPathService } from '@/features/learning/learning-path/api/learningPathService';
import { getStorageKey, LEGACY_STORAGE_KEY } from '../context/OnboardingContext';
import { buildOnboardingRecommendation } from './recommendationEngine';
import { normalizeCefrLevel, notifyUserLevelChanged } from '@/shared/utils/userLevel';

const pending = new Map();
const resultOf = response => response?.result ?? response;

export const onboardingService = {
  readGuestProgress(user) {
    try {
      const key = getStorageKey(user);
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return key === 'hola:onboarding:guest' || data?.ownerKey === key ? data : null;
    } catch {
      return null;
    }
  },

  hasCompletedExperience(user) {
    const data = this.readGuestProgress(user);
    return Boolean(data?.guestExperienceCompleted || data?.firstLessonCompleted || data?.placementTestCompleted);
  },

  async syncProgress(explicitData, user) {
    const data = explicitData || this.readGuestProgress(user);
    if (!data) return { skipped: true };
    const token = localStorage.getItem('token');
    if (!token) return { success: false, pendingAuthentication: true };
    const requireSameSession = () => {
      if (localStorage.getItem('token') !== token) throw new Error('The sign-in session has changed.');
    };

    const profile = await learnerService.getProfile();
    requireSameSession();
    if (!profile?.id || !profile?.createdAt) throw new Error('Unable to verify the current account.');
    const key = getStorageKey(profile);
    if (user && getStorageKey(user) !== key) throw new Error('The signed-in account has changed.');
    if (data.ownerKey !== key) throw new Error('This onboarding result belongs to another account.');
    const flightKey = `${key}:${token}`;
    if (pending.has(flightKey)) return pending.get(flightKey);

    const task = (async () => {
      const recommendation = buildOnboardingRecommendation(data);
      const placementLevel = normalizeCefrLevel(data.placementResult?.assessedLevel
        || data.placementResult?.targetLevel);
      const proposedLevel = placementLevel || normalizeCefrLevel(recommendation.targetLevel);
      if (!proposedLevel) throw new Error('No valid starting level was found.');

      const beforePath = await learningPathService.me();
      requireSameSession();
      const savedLevel = normalizeCefrLevel(beforePath?.preferences?.level);
      const profileLevel = normalizeCefrLevel(profile.targetLevel);
      const targetLevel = savedLevel || profileLevel || proposedLevel;

      if (!profile.onboardingCompleted) {
        requireSameSession();
        const saved = resultOf(await learnerService.saveOnboarding({
          nativeLanguage: profile.nativeLanguage || 'en',
          learningGoal: recommendation.goalId,
          targetLevel,
          dailyLearningGoalMinutes: data.dailyGoalMinutes,
          country: profile.country || '',
        }));
        if (saved?.onboardingCompleted !== true) throw new Error('Onboarding was not saved.');
      }

      if (!savedLevel) {
        requireSameSession();
        const updated = await learningPathService.updatePreferences({
          level: targetLevel,
          levelSource: profileLevel && profileLevel !== proposedLevel ? 'PROFILE'
            : placementLevel ? 'PLACEMENT' : 'ONBOARDING',
          learningGoals: [...new Set([
            recommendation.goalId,
            ...(recommendation.secondaryGoalIds || []),
          ].filter(Boolean))],
          dailyStudyMinutes: data.dailyGoalMinutes || 15,
          placementTakenAt: placementLevel ? data.placementResult?.completedAt || null : null,
        });
        if (normalizeCefrLevel(updated?.preferences?.level) !== targetLevel || updated?.requiresLevel)
          throw new Error('Learning Path level was not saved.');
      }

      const [verifiedProfile, verifiedPath] = await Promise.all([
        learnerService.getProfile(), learningPathService.me(),
      ]);
      requireSameSession();
      const verifiedLevel = normalizeCefrLevel(verifiedPath?.preferences?.level);
      if (getStorageKey(verifiedProfile) !== key || verifiedProfile?.onboardingCompleted !== true
          || verifiedPath?.requiresLevel || !verifiedLevel) {
        throw new Error('The saved onboarding state could not be verified.');
      }

      // An advanced backend level takes precedence over an old local result.
      const next = { ...data, onboardingCompleted: true, recommendation,
        syncStatus: { profile: 'synced', activityResult: 'learning-path-synced',
          syncedAt: new Date().toISOString(), level: verifiedLevel } };
      try {
        localStorage.setItem(key, JSON.stringify(next));
        localStorage.removeItem(LEGACY_STORAGE_KEY);
        localStorage.removeItem('hola:onboarding:guest');
      } catch { /* Backend confirmation is authoritative. */ }
      notifyUserLevelChanged(verifiedLevel);
      return { success: true, profile: verifiedProfile, path: verifiedPath, level: verifiedLevel };
    })();
    pending.set(flightKey, task);
    try { return await task; }
    finally { pending.delete(flightKey); }
  },
};
