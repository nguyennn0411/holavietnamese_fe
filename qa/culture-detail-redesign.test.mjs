import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('culture detail reuses notebook, toast and canonical destination/scenario routes', async () => {
  const page = await read('src/features/culture/pages/culture/CultureDetailPage.jsx');
  assert.match(page, /SaveVocabularyButton/);
  assert.match(page, /vocabularyService\.list/);
  assert.match(page, /article\.linkedDestinations/);
  assert.match(page, /article\.primaryScenario/);
  assert.doesNotMatch(page, /cultureScenarioIds/);
  assert.match(page, /ROUTES\.LEARNER_DESTINATION_DETAIL/);
  assert.match(page, /ROUTES\.AI_SCENARIO_DETAIL/);
  assert.doesNotMatch(page, /toastMessage|<Notice/);
  assert.equal((page.match(/'Hỏi AI Tutor'/g) || []).length, 1);
});

test('culture detail is wide, two-column and responsive without changing global layout', async () => {
  const css = await read('src/styles/design-system.css');
  // Formatting-insensitive: the stylesheet may be minified or pretty-printed.
  const override = css.slice(css.lastIndexOf('/* Compact editorial refinement')).replace(/\s*([{}:;,()])\s*/g, '$1');
  assert.match(override, /max-width:1680px/);
  assert.match(override, /grid-template-columns:minmax\(0,3fr\)\s?minmax\(260px,320px\)/);
  assert.match(override, /height:300px/);
  assert.match(override, /@media\(max-width:900px\)/);
  assert.match(override, /@media\(max-width:700px\)/);
});

test('related culture fallback applies deterministic priority and excludes hidden records', async () => {
  const service = await read('src/features/culture/api/cultureService.js');
  assert.match(service, /relatedArticles.*priority/s);
  assert.match(service, /candidate\.destination === article\.destination/);
  assert.match(service, /candidate\.category === article\.category/);
  assert.match(service, /DRAFT.*ARCHIVED/);
});
