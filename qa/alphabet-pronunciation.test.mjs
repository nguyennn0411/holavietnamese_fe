import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

import {
  entriesForTile,
  getVietSyllablesAudioUrl,
  VIETSYLLABLES_ASSET_HOST,
  VIETSYLLABLES_VOICE,
} from '../src/features/alphabet/pronunciation.js';

test('builds the same audio path format as the VietSyllables player', () => {
  assert.equal(
    getVietSyllablesAudioUrl('b', 'a', 'none'),
    `${VIETSYLLABLES_ASSET_HOST}/${VIETSYLLABLES_VOICE}/b/a_none.mp3`,
  );
  assert.equal(
    getVietSyllablesAudioUrl('∅', 'ê', 'grave'),
    `${VIETSYLLABLES_ASSET_HOST}/${VIETSYLLABLES_VOICE}/%E2%88%85/%C3%AA_grave.mp3`,
  );
  assert.equal(
    getVietSyllablesAudioUrl('', 'ương', 'acute'),
    `${VIETSYLLABLES_ASSET_HOST}/${VIETSYLLABLES_VOICE}/%E2%88%85/%C6%B0%C6%A1ng_acute.mp3`,
  );
});

test('every letter, consonant-group and tone tile plays a bundled recording', () => {
  const data = JSON.parse(readFileSync(new URL('../src/features/alphabet/alphabet.json', import.meta.url), 'utf8'));
  for (const item of [...data.letters, ...data.consonantGroups, ...data.tones]) {
    const entries = entriesForTile(item, 'letters');
    assert.equal(entries.length, 1);
    assert.equal(entries[0].spoken, item.reading);
    assert.ok(existsSync(new URL(`../public${entries[0].url.split('?')[0]}`, import.meta.url)), entries[0].url);
  }
});
