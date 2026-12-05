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

export function notifyUserLevelChanged(level) {
  if (typeof window === 'undefined') return;
  const normalized = normalizeCefrLevel(level);
  window.dispatchEvent(new CustomEvent(USER_LEVEL_CHANGED_EVENT, {
    detail: { level: normalized },
  }));
}
