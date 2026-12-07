// One list of learning goals, shared by the Learning Path preferences and the Profile page.
// Stored in learning_path_preferences.learning_goals (PATCH /api/learning-path/preferences).
export const GOAL_OPTIONS = [
  { id: 'connection', labelVi: 'Giao tiếp gia đình & bạn bè', labelEn: 'Family & Friends', icon: '💬' },
  { id: 'travel', labelVi: 'Du lịch & đời sống', labelEn: 'Travel & Daily Life', icon: '✈️' },
  { id: 'work', labelVi: 'Công việc & học tập', labelEn: 'Work & Study', icon: '💼' },
  { id: 'culture', labelVi: 'Văn hóa Việt Nam', labelEn: 'Vietnamese Culture', icon: '🏛️' },
  { id: 'challenge', labelVi: 'Kỹ năng toàn diện & luyện thi', labelEn: 'Comprehensive Mastery', icon: '🎯' },
  { id: 'other', labelVi: 'Khám phá tự do', labelEn: 'General Exploration', icon: '🧭' },
];

// Older ids (from earlier onboarding / profile versions) mapped to the current list.
const LEGACY_GOALS = {
  daily_communication: 'connection',
  exam_vsl: 'challenge',
};

export const normalizeGoalId = (id) => LEGACY_GOALS[id] || id;

export const goalOption = (id) => GOAL_OPTIONS.find((g) => g.id === normalizeGoalId(id));

/** Known goal ids, legacy ids converted, duplicates and unknown values dropped. */
export const normalizeGoals = (ids) => {
  const list = Array.isArray(ids) ? ids : ids ? [ids] : [];
  return [...new Set(list.map(normalizeGoalId))].filter((id) => goalOption(id));
};
