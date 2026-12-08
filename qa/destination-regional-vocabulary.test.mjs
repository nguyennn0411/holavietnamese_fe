import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import axios from 'axios';

let currentRole = 'CONTENT_CREATOR';
const calls = [];
globalThis.localStorage = {
  getItem: (key) => (key === 'token' ? 'dest-regional-token' : key === 'role' ? currentRole : null),
  removeItem() {},
};
globalThis.window = { location: { pathname: '/content/destinations/1', search: '', assign() {} } };
globalThis.__destRegionalTest = { axios };

const load = (source) => import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const { default: client } = await load(
  (await fs.readFile(new URL('../src/shared/api/axiosClient.js', import.meta.url), 'utf8'))
    .replace("import axios from 'axios';", 'const { axios } = globalThis.__destRegionalTest;')
    .replace('import.meta.env.VITE_API_BASE_URL', '({}).VITE_API_BASE_URL'),
);
globalThis.__destRegionalTest.client = client;
const { destinationExploreService } = await load(
  (await fs.readFile(new URL('../src/features/explore/api/destinationExploreService.js', import.meta.url), 'utf8'))
    .replace(/import axiosClient from [^;]+;/, 'const axiosClient = globalThis.__destRegionalTest.client;'),
);

client.defaults.adapter = async (config) => {
  calls.push(config);
  if (config.url.endsWith('/vocabulary-candidates')) {
    return {
      config,
      status: 200,
      statusText: 'OK',
      headers: {},
      data: {
        code: 1000,
        result: [
          {
            id: 10,
            word: 'lợn',
            pronunciation: '/ləːn˧˨ʔ/',
            status: 'PUBLISHED',
            regionalVariants: [{ id: 101, vocabularyId: 10, region: config.params.region, word: 'heo' }],
          },
        ],
      },
    };
  }
  if (config.url.endsWith('/vocabulary-variants')) {
    return {
      config,
      status: 200,
      statusText: 'OK',
      headers: {},
      data: {
        code: 1000,
        result: [{ id: 101, vocabularyId: 10, region: config.params.region, word: 'heo' }],
      },
    };
  }
  return { config, status: 200, statusText: 'OK', headers: {}, data: { code: 1000, result: [] } };
};

test('destinationExploreService.vocabularyCandidates queries Content Creator endpoint with region & mode', async () => {
  calls.length = 0;
  const controller = new AbortController();
  const rows = await destinationExploreService.vocabularyCandidates(
    { keyword: 'heo', region: 'SOUTH', regionalOnly: true },
    { signal: controller.signal },
  );

  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 10);
  assert.equal(calls[0].method, 'get');
  assert.equal(calls[0].url, '/api/content/destinations/vocabulary-candidates');
  assert.deepEqual(calls[0].params, { keyword: 'heo', region: 'SOUTH', regionalOnly: true });
  assert.equal(calls[0].signal, controller.signal);

  const allModeRows = await destinationExploreService.vocabularyCandidates(
    { keyword: 'cảm ơn', region: 'NORTH', regionalOnly: false },
  );
  assert.equal(allModeRows.length, 1);
  assert.deepEqual(calls[1].params, { keyword: 'cảm ơn', region: 'NORTH', regionalOnly: false });
});

test('destinationExploreService.vocabularyVariants deduplicates IDs and short-circuits when missing region or IDs', async () => {
  calls.length = 0;
  assert.deepEqual(await destinationExploreService.vocabularyVariants([], 'SOUTH'), []);
  assert.deepEqual(await destinationExploreService.vocabularyVariants([10, 20], ''), []);
  assert.equal(calls.length, 0);

  currentRole = 'ADMIN';
  const variants = await destinationExploreService.vocabularyVariants([10, 10, '20'], 'CENTRAL');
  assert.equal(variants.length, 1);
  assert.equal(calls[0].url, '/api/admin/destinations/vocabulary-variants');
  assert.deepEqual(calls[0].params, { region: 'CENTRAL', vocabularyIds: '10,20' });
});

test('Destination editor, studio, form, and admin detail enforce automatic region filtering & non-destructive switching', async () => {
  const editorSource = await fs.readFile(new URL('../src/features/explore/components/DestinationContentEditor.jsx', import.meta.url), 'utf8');
  const studioSource = await fs.readFile(new URL('../src/features/explore/management/DestinationStudioEditor.jsx', import.meta.url), 'utf8');
  const formSource = await fs.readFile(new URL('../src/features/explore/components/DestinationForm.jsx', import.meta.url), 'utf8');
  const adminDetailSource = await fs.readFile(new URL('../src/features/explore/management/DestinationManagementDetailPage.jsx', import.meta.url), 'utf8');

  // Studio and Form pass live draft.region (including unsaved edits) to DestinationContentEditor
  assert.match(studioSource, /<DestinationContentEditor[\s\S]*region=\{draft\.region\}/);
  assert.match(formSource, /<DestinationContentEditor[\s\S]*region=\{draft\.region\}/);

  // Studio Preview recomputes variants for draft.region
  assert.match(studioSource, /vocabularyVariants\(ids,\s*draft\.region/);
  assert.match(studioSource, /<DestinationRegion value=\{draft\.region\} \/>/);

  // DestinationContentEditor defaults to regional-only mode and supports 'all' mode
  assert.match(editorSource, /useState\('regional'\)/);
  assert.match(editorSource, /Có biến thể vùng miền/);
  assert.match(editorSource, /Tất cả từ phù hợp/);
  assert.match(editorSource, /Vùng miền điểm đến:/);

  // Uses master IDs in payload, filters variants strictly by region, recomputes variants without deleting linked words
  assert.match(editorSource, /vocabularyIds:\s*\(current\.words \|\| \[\]\)\.map\(\(w\) => w\.id\)/);
  assert.match(editorSource, /variant\?\.region === region/);
  assert.match(editorSource, /vocabularyVariants\(ids,\s*region/);

  // Admin review page filters displayed variants strictly by entry.region
  assert.match(adminDetailSource, /\(item\.regionalVariants \|\| \[\]\)\.filter\(\(v\) => v\?\.region === entry\.region\)/);
  assert.match(adminDetailSource, /<DestinationRegion value=\{entry\.region\} \/>/);
});
