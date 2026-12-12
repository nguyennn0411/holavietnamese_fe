import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('aiRoleplayService fetches scenario detail by exact ID without SCENARIOS[0] fallback', async () => {
  const service = await read('src/features/ai/api/aiRoleplayService.js');

  assert.match(service, /const scenarioDetailCache = new Map\(\)/);
  assert.match(service, /async fetchScenarioDetail\(id, options = \{\}\)/);
  assert.match(service, /\/api\/ai\/scenarios\/\$\{encodeURIComponent\(/);
  assert.match(service, /String\(data\.id\) !== String\(/);

  // Never fallback to SCENARIOS[0] for unknown scenarios or missing images
  assert.doesNotMatch(service, /\|\|\s*SCENARIOS\[0\]/);
  assert.doesNotMatch(service, /SCENARIOS\[0\]\.thumbnail/);
  assert.doesNotMatch(service, /SCENARIOS\[0\]\.coverImage/);
  assert.doesNotMatch(service, /if \(!id \|\| typeof id !== 'string'\) return 'goi-mon-pho-ha-noi'/);
  assert.doesNotMatch(service, /id\.includes\(s\.id\)/);
});

test('ScenarioDetailPage loads scenario asynchronously by route ID and guards against stale data', async () => {
  const page = await read('src/features/ai/pages/roleplay/ScenarioDetailPage.jsx');

  assert.match(page, /useAsyncResource/);
  assert.match(page, /aiRoleplayService\.fetchScenarioDetail\(id, \{ signal \}\)/);
  assert.match(page, /String\(resource\.data\.id\) === String\(id\)/);
  assert.match(page, /generatePath\(ROUTES\.AI_ROLEPLAY, \{ id: scenario\.id \}\)/);
  assert.doesNotMatch(page, /aiRoleplayService\.getScenario\(id\)/);
  assert.doesNotMatch(page, /window\.location\.reload/);
});

test('RoleplaySessionPage waits for verified scenario detail before initializing session', async () => {
  const page = await read('src/features/ai/pages/roleplay/RoleplaySessionPage.jsx');

  assert.match(page, /aiRoleplayService\.fetchScenarioDetail\(id, \{ signal \}\)/);
  assert.match(page, /String\(scenarioResource\.data\.id\) === String\(id\)/);
  assert.match(page, /if \(!id \|\| !scenario \|\| String\(scenario\.id\) !== String\(id\)\) return/);
  assert.doesNotMatch(page, /const scenario = aiRoleplayService\.getScenario\(id\)/);
});
