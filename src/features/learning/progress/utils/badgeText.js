/**
 * Badge names and descriptions are stored in Vietnamese. In English mode the description is built
 * from the badge condition (so badges added later by an admin still read in English) and the names
 * of the built-in badges are translated by their code.
 */

const BADGE_NAMES_EN = {
  FIRST_LESSON: 'First Steps',
  LESSON_5: 'Diligent Learner',
  LESSON_20: 'Steady Journey',
  STREAK_3_DAYS: 'Spark the Flame',
  STREAK_7_DAYS: 'Golden Habit',
  STREAK_14_DAYS: 'Unwavering',
  STREAK_30_DAYS: 'Eternal Flame Keeper',
  VOCAB_10: 'First Word Garden',
  VOCAB_50: 'Word Collector',
  VOCAB_100: 'Living Dictionary',
  QUIZ_PERFECT_1: 'Eagle Eye',
  QUIZ_MASTER: 'Quiz Master',
  AI_ROLEPLAY_1: 'First Hello',
  AI_ROLEPLAY_5: 'Confident Speaker',
};

const plural = (count, one, many) => (Number(count) === 1 ? one : many);

const CONDITION_DESCRIPTIONS_EN = {
  LESSON_COMPLETED: (n) => (Number(n) === 1
    ? 'Complete your first lesson'
    : `Complete ${n} Vietnamese lessons`),
  STREAK_DAYS: (n) => `Keep a ${n}-day learning streak`,
  VOCAB_LEARNED: (n) => `Learn and save ${n} ${plural(n, 'word', 'words')} to your notebook`,
  QUIZ_PERFECT: (n) => (Number(n) === 1
    ? 'Score a perfect 100% on a quiz'
    : `Score a perfect 100% on ${n} quizzes`),
  AI_ROLEPLAY_COMPLETED: (n) => (Number(n) === 1
    ? 'Complete your first AI conversation practice'
    : `Complete ${n} AI conversation scenarios`),
};

const isVietnamese = (language) => String(language || 'en').toLowerCase().startsWith('vi');

// Tên / mô tả huy hiệu theo ngôn ngữ.
export function badgeName(badge, language) {
  if (!badge) return '';
  if (isVietnamese(language)) return badge.name || '';
  return BADGE_NAMES_EN[badge.code] || badge.nameEn || badge.name || '';
}

export function badgeDescription(badge, language) {
  if (!badge) return '';
  if (isVietnamese(language)) return badge.description || '';
  const build = CONDITION_DESCRIPTIONS_EN[badge.conditionType];
  if (build && badge.conditionValue != null) return build(badge.conditionValue);
  return badge.descriptionEn || badge.description || '';
}
