import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  PARTS_OF_SPEECH,
  PART_OF_SPEECH_CODES,
  dictionaryQuery,
  matchingMeaning,
  partOfSpeechLabel,
} from '../src/features/vocabulary/models/Dictionary.js';

test('Part of speech filter metadata supports bilingual VI/EN labels and real dictionary codes', () => {
  for (const code of ['noun', 'verb', 'adj', 'adv', 'pron', 'phrase']) {
    assert.ok(PART_OF_SPEECH_CODES.includes(code));
    assert.ok(PARTS_OF_SPEECH[code]);
  }
  assert.equal(partOfSpeechLabel('adj', 'vi'), 'Tính từ');
  assert.equal(partOfSpeechLabel('adj', 'en'), 'Adjective');
  assert.equal(partOfSpeechLabel('phrase', 'vi'), 'Cụm từ');
  assert.equal(partOfSpeechLabel('phrase', 'en'), 'Phrase');

  assert.deepEqual(dictionaryQuery(new URLSearchParams('partOfSpeech=  ADJ  ')), {
    keyword: '',
    level: '',
    topic: '',
    partOfSpeech: 'adj',
    page: 0,
    size: 20,
  });
  assert.equal(dictionaryQuery(new URLSearchParams('partOfSpeech=')).partOfSpeech, '');
});

test('vocabularyCatalogService forwards partOfSpeech when selected and omits it when cleared', async () => {
  const calls = [];
  globalThis.__catalogTestClient = {
    get: async (path, options) => {
      calls.push([path, options]);
      return { result: { content: [], totalElements: 0 } };
    },
  };
  const source = (await fs.readFile(new URL('../src/features/vocabulary/api/vocabularyCatalogService.js', import.meta.url), 'utf8'))
    .replace(/import axiosClient from [^;\n]+;?/, 'const axiosClient = globalThis.__catalogTestClient;');
  const { vocabularyCatalogService } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

  await vocabularyCatalogService.search({ keyword: '', level: 'A1', topic: 'FOOD', partOfSpeech: 'noun', page: 0, size: 20 });
  await vocabularyCatalogService.search({ keyword: '', level: 'A1', topic: 'FOOD', partOfSpeech: '', page: 0, size: 20 });

  assert.deepEqual(calls[0][1].params, { level: 'A1', topic: 'FOOD', partOfSpeech: 'noun', page: 0, size: 20 });
  assert.deepEqual(calls[1][1].params, { level: 'A1', topic: 'FOOD', page: 0, size: 20 });
});

test('Quick save from a multi-meaning card preserves displayed meaning and masterVocabularyId', async () => {
  const posted = [];
  const events = [];
  globalThis.__vocabServiceClient = {
    post: async (url, body) => {
      posted.push([url, body]);
      return { ...body, id: 55 };
    },
    delete: async (url) => {
      posted.push(['DELETE', url]);
      return null;
    },
  };
  globalThis.window = {
    dispatchEvent: (event) => events.push(event),
  };
  globalThis.CustomEvent = class {
    constructor(type, init) {
      this.type = type;
      this.detail = init?.detail;
    }
  };

  try {
    const source = (await fs.readFile(new URL('../src/features/vocabulary/api/vocabularyService.js', import.meta.url), 'utf8'))
      .replace(/import axiosClient from [^;\n]+;?/, 'const axiosClient = globalThis.__vocabServiceClient;')
      .replace(/import \{ VocabularyEntry \} from [^;\n]+;?/, 'class VocabularyEntry { constructor(d) { Object.assign(this, d); } }');
    const { vocabularyService, VOCABULARY_NOTEBOOK_CHANGED_EVENT } = await import(
      `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
    );

    const multiMeaningEntry = {
      id: 202,
      word: 'học',
      pronunciation: '/hawk/',
      partOfSpeech: 'verb',
      meanings: [
        { id: 1, translationEn: 'learn', definitionVi: 'Tiếp thu kiến thức.' },
        { id: 2, translationEn: 'study', definitionVi: 'Nghiên cứu bài học.', usageNote: 'Nghĩa thứ hai' },
      ],
    };

    const displayedMeaning = matchingMeaning(multiMeaningEntry, 'study');
    assert.equal(displayedMeaning.id, 2);
    const cardSelectedEntry = { ...multiMeaningEntry, meanings: [displayedMeaning] };

    const saved = await vocabularyService.saveWord(cardSelectedEntry);
    assert.equal(saved.id, 55);
    assert.equal(posted[0][0], '/api/me/vocabulary');
    assert.equal(posted[0][1].masterVocabularyId, 202);
    assert.equal(posted[0][1].meaning, 'study');
    assert.equal(posted[0][1].note, 'Nghĩa thứ hai');
    assert.equal(events[0].type, VOCABULARY_NOTEBOOK_CHANGED_EVENT);
    assert.equal(events[0].detail.action, 'add');

    await vocabularyService.delete(55);
    assert.equal(events[1].type, VOCABULARY_NOTEBOOK_CHANGED_EVENT);
    assert.equal(events[1].detail.action, 'delete');
    assert.equal(events[1].detail.id, 55);
  } finally {
    delete globalThis.window;
    delete globalThis.CustomEvent;
  }
});

test('VocabularyCatalogPage and SaveVocabularyButton wire batch saved status, POS select, and compact save icon', async () => {
  const catalogPage = await fs.readFile(new URL('../src/features/vocabulary/pages/VocabularyCatalogPage.jsx', import.meta.url), 'utf8');
  const saveButton = await fs.readFile(new URL('../src/features/vocabulary/components/SaveVocabularyButton.jsx', import.meta.url), 'utf8');
  const css = await fs.readFile(new URL('../src/features/vocabulary/components/dictionary.css', import.meta.url), 'utf8');

  // Filter order: search box -> level -> topic -> partOfSpeech using HolaNativeSelect
  const levelIdx = catalogPage.indexOf("filter('level'");
  const topicIdx = catalogPage.indexOf("filter('topic'");
  const posIdx = catalogPage.indexOf("filter('partOfSpeech'");
  assert.ok(levelIdx > 0 && topicIdx > levelIdx && posIdx > topicIdx);
  assert.match(catalogPage, /Tất cả từ loại/);
  assert.match(catalogPage, /All parts of speech/);
  assert.match(catalogPage, /PART_OF_SPEECH_CODES\.map/);

  // Batch loading via /api/me/vocabulary list and matching strictly by masterVocabularyId
  assert.match(catalogPage, /vocabularyService\.list\(\{\}/);
  assert.doesNotMatch(catalogPage, /vocabularyService\.findByMaster/);
  assert.match(catalogPage, /savedByMasterId\.get\(Number\(item\.id\)\)/);
  assert.match(catalogPage, /<SaveVocabularyButton[\s\S]*?\bcompact\b/);
  assert.doesNotMatch(catalogPage, /<SaveVocabularyButton[\s\S]*?\bshowLabel\b/);

  // SaveVocabularyButton protects against rapid clicks, handles 409, avoids global button styles, and stops event propagation
  assert.match(saveButton, /vocab-action-btn/);
  assert.match(saveButton, /event\?\.preventDefault\(\)/);
  assert.match(saveButton, /event\?\.stopPropagation\(\)/);
  assert.match(saveButton, /submitting\.current/);
  assert.match(saveButton, /saveError\?\.status === 409/);
  assert.match(saveButton, /BookmarkCheck/);
  assert.match(saveButton, /Bookmark/);

  // Compact mode (both icon-only & labeled) always uses toast notifications after API confirmation and never renders inline Notice in cards
  assert.match(saveButton, /if \(compact\) toast\.success\(text\)/);
  assert.match(saveButton, /if \(compact\) toast\.info\(info\)/);
  assert.match(saveButton, /if \(compact\) toast\.error\(failureMessage\)/);
  assert.match(saveButton, /\{!compact && message &&/);
  assert.match(saveButton, /\{!compact && error &&/);
  assert.doesNotMatch(saveButton, /isLabeledCompact\)\s*toast\.|!isLabeledCompact\s*&&/);

  // CSS enforces 3-column filter row, shared 5/4/3/2/1 responsive card grid, and save pill
  assert.match(css, /\.dictionary-learning-filters\{[^}]*repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(css, /\.dictionary-entry-grid-container\{container-type:inline-size/);
  assert.match(css, /@container dictionary-grid \(min-width:520px\)\{\.dictionary-entry-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}\}/);
  assert.match(css, /@container dictionary-grid \(min-width:1180px\)\{\.dictionary-entry-grid\{grid-template-columns:repeat\(5,minmax\(0,1fr\)\)\}\}/);
  assert.match(css, /\.vocabulary-save-icon\.vocab-action-btn/);
  assert.match(css, /grid-template-rows:subgrid/);
});
