import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('content creator and admin course review UI uses the protected workflow', () => {
  const page = read('src/features/learning/management/pages/ContentManagementPages.jsx');
  const studio = read('src/features/learning/management/components/CourseStudio.jsx');
  const service = read('src/features/learning/api/contentService.js');

  assert.match(page, /isAdmin && kind === 'courses' \? 'REVIEW' : ''/);
  assert.match(page, /Chờ Admin duyệt/);
  assert.doesNotMatch(page, /step=publish/);

  assert.match(studio, /const passedStep = isPublished \|\| creatorSubmitted \|\| index < maxVisitedStepIndex;/);
  assert.match(studio, /stepDataReady && passedStep && \(!isActive \|\| isPublished \|\| \(creatorSubmitted && item\.id === 'publish'\)\)/);
  assert.match(studio, /contentService\.submitCourse\(course\.id\)/);
  assert.match(studio, /contentService\.reviewCourse\(course\.id, 'APPROVE'/);
  assert.match(studio, /contentService\.reviewCourse\(course\.id, 'REJECT'/);
  assert.match(studio, /disabled=\{busy \|\| !reviewNote\.trim\(\)\}/);
  assert.match(service, /managementResourcePath\(`\/courses\/\$\{id\}\/submit`\)/);
  assert.match(service, /managementResourcePath\(`\/courses\/\$\{id\}\/review`\)/);
  assert.doesNotMatch(studio, /Xuất Excel gửi Admin/);
  assert.doesNotMatch(service, /\/api\/admin\/courses\/\$\{id\}\/export/);
});

test('admin courses defaults to all statuses and dynamically updates status banner according to filter menu', () => {
  const page = read('src/features/learning/management/pages/ContentManagementPages.jsx');

  // Verify status state defaults to '' (all statuses)
  assert.match(page, /const\s*\[status,\s*setStatus\]\s*=\s*useState\(['"]{2}\)/);

  // Verify status banner mapping has all statuses
  assert.match(page, /STATUS_BANNER_CONFIG/);
  assert.match(page, /Tất cả khóa học/);
  assert.match(page, /Chờ Admin duyệt/);
  assert.match(page, /Bản nháp/);
  assert.match(page, /Cần chỉnh sửa/);
  assert.match(page, /Đã xuất bản/);
  assert.match(page, /Lưu trữ/);

  // Dynamic banner binding
  assert.match(page, /STATUS_BANNER_CONFIG\[status\]/);
});

test('learner header exposes Manage Courses to content creators', () => {
  const shell = read('src/shared/components/learner/LearnerShell.jsx');
  const menu = read('src/shared/components/layout/UserMenu.jsx');

  assert.match(shell, /const isContentCreator = role === 'CONTENT_CREATOR'/);
  assert.match(shell, /<UserMenu user=\{user\} isAdmin=\{isAdmin\} isContentCreator=\{isContentCreator\}/);
  assert.match(menu, /isContentCreator && !isAdmin/);
  assert.match(menu, /to=\{ROUTES\.CONTENT_COURSES\}/);
  assert.match(menu, /en="Manage Courses"/);
});

test('course preview expands lesson content directly below the selected lesson', () => {
  const studio = read('src/features/learning/management/components/CourseStudio.jsx');
  const lessonActivities = read('src/features/learning/lesson/components/LessonActivities.jsx');
  // Formatting-insensitive: the stylesheet may be minified or pretty-printed.
  const designSystem = read('src/styles/design-system.css').replace(/\s*([{}:;,()])\s*/g, '$1');

  assert.match(studio, /studio-preview-lesson-block/);
  assert.match(studio, /lessonId === lesson\.id && <section className="studio-lesson-preview-inline">/);
  assert.match(studio, /setLessonId\(current => current === lesson\.id \? null : lesson\.id\)/);
  assert.match(studio, /previewLesson=\{lesson\} previewAll/);
  assert.match(lessonActivities, /previewAll \? \(/);
  assert.match(lessonActivities, /<LessonAllActivitiesPreview key=\{lesson\.id\} lesson=\{lesson\}/);
  assert.match(lessonActivities, /hasImage \? 'activity-has-image' : 'activity-no-image'/);
  assert.match(lessonActivities, /const hasImage = activityHasImage\(activity\);/);
  assert.match(designSystem, /activity-no-image \.activity-intro\{[^}]*text-align:justify/);
  assert.match(designSystem, /activity-has-image \.activity-intro\{text-align:left/);
  assert.doesNotMatch(studio, /lessonId && <section className="studio-panel">/);
});
