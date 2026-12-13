export const CEFR_LEVELS = Object.freeze(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);

export const USER_LEVEL_CHANGED_EVENT = 'hola:learning-level-changed';

export function normalizeCefrLevel(value) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  return CEFR_LEVELS.includes(normalized) ? normalized : null;
}

export function extractLearningPathLevel(pathData) {
  if (!pathData || typeof pathData !== 'object') return null;
  const fromPreferences = normalizeCefrLevel(pathData.preferences?.level);
  if (fromPreferences) return fromPreferences;
  if (pathData.requiresLevel === true) return null;
  return normalizeCefrLevel(pathData.progression?.currentLevel);
}

export function resolveHeaderLevel({ stats, user } = {}) {
  if (stats?.levelLoaded) {
    return normalizeCefrLevel(stats.level) || '—';
  }
  return (
    normalizeCefrLevel(stats?.level)
    || normalizeCefrLevel(user?.targetLevel)
    || normalizeCefrLevel(user?.level)
    || '—'
  );
}

/**
 * Shared authoritative learner CEFR level resolver (same rules as Header & Learning Path).
 * Never uses activeCourse.level or XP level.
 */
export function resolveLearnerCefrLevel({ stats, pathData, pathLoaded = false, user } = {}) {
  if (stats?.levelLoaded) {
    return normalizeCefrLevel(stats.level);
  }
  if (pathLoaded) {
    return extractLearningPathLevel(pathData);
  }
  return (
    normalizeCefrLevel(stats?.level)
    || normalizeCefrLevel(user?.targetLevel)
    || normalizeCefrLevel(user?.level)
    || null
  );
}

/**
 * Pure helper to determine whether the Vocabulary Catalog should automatically
 * apply or update its default CEFR level filter without overriding manual user filters.
 */
export function nextAutoVocabularyLevel({
  queryLevel = '',
  hasOtherSearchCriteria = false,
  learnerLevel = null,
  levelReady = false,
  autoAppliedLevel = null,
  manuallyOverridden = false,
} = {}) {
  if (!levelReady || manuallyOverridden) {
    return { shouldUpdate: false, nextLevel: queryLevel || '' };
  }
  const normalizedLearner = normalizeCefrLevel(learnerLevel);

  // Initial automatic default filter when no search criteria are active
  if (!queryLevel && !hasOtherSearchCriteria && autoAppliedLevel === null) {
    if (!normalizedLearner) {
      return { shouldUpdate: false, nextLevel: '' };
    }
    return { shouldUpdate: true, nextLevel: normalizedLearner };
  }

  // React to authoritative learner-level change ONLY if current filter was auto-applied
  if (autoAppliedLevel !== null && queryLevel === autoAppliedLevel && normalizedLearner !== queryLevel) {
    return { shouldUpdate: true, nextLevel: normalizedLearner || '' };
  }

  return { shouldUpdate: false, nextLevel: queryLevel || '' };
}

export function notifyUserLevelChanged(level) {
  if (typeof window === 'undefined') return;
  const normalized = normalizeCefrLevel(level);
  window.dispatchEvent(new CustomEvent(USER_LEVEL_CHANGED_EVENT, {
    detail: { level: normalized },
  }));
}
