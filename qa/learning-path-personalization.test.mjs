import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const read = (path) => fs.readFile(new URL(path, import.meta.url), 'utf8');

test('Learning Path reads and mutates real backend resources', async () => {
  const [service, hook] = await Promise.all([
    read('../src/features/learning/learning-path/api/learningPathService.js'),
    read('../src/features/learning/learning-path/hooks/useLearningPath.js'),
  ]);
  assert.match(service, /\/api\/learning-path\/me/);
  assert.match(service, /\/api\/learning-path\/recommendation/);
  assert.match(service, /\/api\/learning-path\/apply/);
  assert.match(service, /\/api\/learning-path\/preferences/);
  assert.match(hook, /AbortController/);
  assert.match(service, /async me\(options = \{\}\)/);
  assert.match(hook, /learningPathService\.me\(signal \? \{ signal \} : \{\}\)/);
  assert.match(hook, /const reload = useCallback\(\(\) => load\(\)/);
});

test('Learning Path renders all required data-backed sections and states', async () => {
  const page = await read('../src/features/learning/learning-path/pages/LearningPathPage.jsx');
  for (const label of ['Personalized Learning', 'Learning Path Progress', 'Continue Learning', 'Interactive Roadmap', 'Recommended Courses']) {
    assert.match(page, new RegExp(label));
  }
  // The "Preferences" form was removed: changing the level there skipped the path's final assessment.
  // Goals are edited in the Profile; the level changes through placement or the final assessment.
  assert.doesNotMatch(page, /Learning preferences|learning-path-preference-trigger|savePreferences/);
  for (const state of ['COMPLETED', 'IN_PROGRESS', 'AVAILABLE', 'LOCKED']) {
    assert.match(page, new RegExp(state));
  }
  assert.match(page, /LearningPathSkeleton/);
  assert.match(page, /Unable to load Learning Path/);
  assert.match(page, /No exact matching course/);
  assert.doesNotMatch(page, /LEVEL_CONFIG|mockLessons|fallbackLessons/);
});

test('applying a recommendation asks for confirmation and preserves existing progress messaging', async () => {
  const [page, service, picker] = await Promise.all([
    read('../src/features/learning/learning-path/pages/LearningPathPage.jsx'),
    read('../src/features/learning/learning-path/api/learningPathService.js'),
    read('../src/features/learning/learning-path/components/ApplyPathDialog.jsx'),
  ]);
  assert.match(page, /!await confirmPathSelection\(courses\)\) return;/);
  assert.doesNotMatch(page, /window\.confirm/);
  assert.match(page, /applyChosenCourses\(\[item\]\)/);
  // The recommended path opens a picker: all courses ticked by default, the learner may untick some.
  assert.match(page, /<ApplyPathDialog/);
  assert.match(page, /path\.applyPath\(courses\.map\(courseIdOf\)\)/);
  assert.match(page, /inCourseOrder\(recommendation\.recommendedPath/);
  assert.match(picker, /learning-path-confirm-list/);
  assert.match(picker, /type="checkbox"/);
  assert.match(picker, /disabled=\{!chosen\.length/);
  assert.match(page, /Recommended course path/);
  assert.match(service, /courseIds/);
  assert.match(page, /Your progress in each course is saved, including courses removed from the path/);
  assert.doesNotMatch(page, /unenroll|deleteEnrollment/);
});

test('Learning Path has responsive styles for desktop and mobile', async () => {
  const css = await read('../src/features/learning/learning-path/styles/learning-path-simple.css');
  assert.match(css, /@media \(max-width: 640px\)/);
  assert.match(css, /learning-path-personalized-hero/);
  assert.match(css, /learning-path-skeleton/);
  assert.match(css, /is-in-progress/);
});
