import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('AI Scenarios follow the Content Creator authoring -> Admin review workflow like Courses', () => {
  const routes = read('src/constants/routes.js');
  const adminRoute = read('src/shared/components/common/BackOfficeRoute.jsx');
  const layout = read('src/shared/layouts/BackOfficeLayout.jsx');
  const router = read('src/app/router/AppRouter.jsx');
  const service = read('src/features/ai/api/backOfficeCultureAiService.js');
  const listPage = read('src/features/ai/management/AiScenariosManagementPage.jsx');
  const builderPage = read('src/features/ai/management/AiScenarioManagementBuilderPage.jsx');

  // Routes, navigation & role path separation (/content/ai-scenarios vs /admin/ai-scenarios)
  assert.match(routes, /CONTENT_AI_SCENARIOS:\s*['"]\/content\/ai-scenarios['"]/);
  assert.match(adminRoute, /['"]\/content\/ai-scenarios['"]/);
  assert.match(adminRoute, /['"]\/admin\/ai-scenarios['"]/);
  assert.match(layout, /to === ROUTES\.ADMIN_AI_SCENARIOS\) finalTo = ROUTES\.CONTENT_AI_SCENARIOS/);
  assert.match(router, /path=\{ROUTES\.CONTENT_AI_SCENARIOS\}/);
  assert.match(router, /path=\{ROUTES\.CONTENT_AI_SCENARIO_NEW\}/);
  assert.match(router, /path=\{ROUTES\.CONTENT_AI_SCENARIO_BUILDER\}/);

  // Management API endpoints route by role and expose submit + review
  assert.match(service, /managementApiPath\(`\/ai\/scenarios\$\{suffix\}`\)/);
  assert.match(service, /\/submit`\)/);
  assert.match(service, /\/review`/);

  // Only Content Creator sees "+ Create new scenario" and "Submit"; Admin sees review queue & Approve/Reject
  assert.match(listPage, /const canCreate = isContentCreator && !isAdmin/);
  assert.match(listPage, /to="\/content\/ai-scenarios\/new"/);
  assert.match(listPage, /submitScenarioRecord\(sc\.id\)/);
  assert.match(listPage, /reviewScenarioRecord\(sc\.id,\s*['"]APPROVE['"]/);
  assert.match(listPage, /Chờ Admin duyệt/);
  assert.match(listPage, /Cần chỉnh sửa/);

  // Scenario Builder locks editing for Admin and requires rejection note on REJECT
  assert.match(builderPage, /const canEdit = isContentCreator && !isAdmin/);
  assert.match(builderPage, /const canReview = isAdmin && !isNew && formData\.status === ['"]REVIEW['"]/);
  assert.match(builderPage, /handleAdminDecision\(['"]APPROVE['"]\)/);
  assert.match(builderPage, /handleAdminDecision\(['"]REJECT['"]\)/);
  assert.match(builderPage, /disabled=\{busy \|\| !reviewNoteInput\.trim\(\)\}/);
});

test('Published AI Scenarios use the same edit-request approval workflow as Courses', () => {
  const service = read('src/features/ai/api/backOfficeCultureAiService.js');
  const listPage = read('src/features/ai/management/AiScenariosManagementPage.jsx');
  const builderPage = read('src/features/ai/management/AiScenarioManagementBuilderPage.jsx');

  assert.match(service, /\/edit-request`/);
  assert.match(service, /\/edit-request\/review`/);
  assert.match(listPage, /sc\.status === 'ACTIVE' && ownsScenario/);
  assert.match(builderPage, /const canRequestEdit = isContentCreator && !isAdmin/);
  assert.match(builderPage, /const canReviewEditRequest = isAdmin/);
  assert.match(builderPage, /handleEditRequestDecision\(['"]APPROVE['"]\)/);
  assert.match(builderPage, /requestScenarioEdit\(/);
});

test('AI Scenarios support Excel workbook template, validate, and import like Courses', () => {
  const service = read('src/features/ai/api/backOfficeCultureAiService.js');
  const listPage = read('src/features/ai/management/AiScenariosManagementPage.jsx');
  const builderPage = read('src/features/ai/management/AiScenarioManagementBuilderPage.jsx');
  const panel = read('src/features/ai/management/AiScenarioWorkbookPanel.jsx');

  assert.match(service, /\/workbook\/template/);
  assert.match(service, /\/workbook\/validate/);
  assert.match(service, /\/workbook\/import/);

  assert.match(listPage, /\/content\/ai-scenarios\/new\?mode=import/);
  assert.match(builderPage, /AiScenarioWorkbookPanel/);
  assert.match(builderPage, /activeTab === ['"]import['"]/);
  assert.match(panel, /scenarioWorkbookTemplate/);
  assert.match(panel, /scenarioWorkbookValidate/);
  assert.match(panel, /scenarioWorkbookImport/);
});
