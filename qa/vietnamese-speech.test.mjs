import test from 'node:test';
import assert from 'node:assert/strict';

import { readdirSync, readFileSync } from 'node:fs';
import {
  pickVietnameseVoice, setDeviceVoiceOnly, setSpeechClips, speakWithVietnameseVoice, speechClipId, speechClipUrl, stopVietnameseSpeech, toSpokenVietnamese,
} from '../src/utils/speech.js';

const english = { lang: 'en-US', name: 'Microsoft David' };
const vietnamese = { lang: 'vi-VN', name: 'Microsoft An' };
const natural = { lang: 'vi-VN', name: 'Microsoft HoaiMy Online (Natural) - Vietnamese (Vietnam)' };

function withVoices(voices, run) {
  const spoken = [];
  const previous = globalThis.window;
  globalThis.window = { speechSynthesis: { getVoices: () => voices, speak: (utterance) => spoken.push(utterance), cancel() {} } };
  return run(spoken).finally(() => { globalThis.window = previous; });
}

test('picks a Vietnamese voice, natural ones first, and never another language', () => {
  assert.equal(pickVietnameseVoice([english, vietnamese, natural]), natural);
  assert.equal(pickVietnameseVoice([english, vietnamese]), vietnamese);
  assert.equal(pickVietnameseVoice([english]), null);
});

test('does not read Vietnamese with an English voice', () => withVoices([english], async (spoken) => {
  let unavailable = 0;
  const started = await speakWithVietnameseVoice({ text: 'Xin chào' }, { onUnavailable: () => { unavailable += 1; } });
  assert.equal(started, false);
  assert.equal(unavailable, 1);
  assert.equal(spoken.length, 0);
}));

test('speaks with the Vietnamese voice when there is one', () => withVoices([english, vietnamese], async (spoken) => {
  assert.equal(await speakWithVietnameseVoice({ text: 'Xin chào' }), true);
  assert.equal(spoken[0].voice, vietnamese);
  assert.equal(spoken[0].lang, 'vi-VN');
}));

test('written symbols are not read aloud and diacritics are kept', () => {
  assert.equal(toSpokenVietnamese('bố / ba'), 'bố, ba');
  assert.equal(toSpokenVietnamese('Em tên là ____ ạ.'), 'Em tên là , ạ.');
  assert.equal(toSpokenVietnamese('“Cháu chào bà ạ.”'), 'Cháu chào bà ạ.');
  assert.equal(toSpokenVietnamese('ngày 2/9'), 'ngày 2/9');
});

const json = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

test('every listed text has its recorded clip, and the index matches the files', () => {
  const files = readdirSync(new URL('../public/assets/speech/v1', import.meta.url)).map((name) => name.replace('.mp3', '')).sort();
  assert.deepEqual([...json('../src/utils/speechClips.json')].sort(), files);
  assert.deepEqual(json('../scripts/speech/texts.json').map(({ id, text }) => {
    assert.equal(speechClipId(text), id, text);
    return id;
  }).sort(), files);
});

test('device-voice-only pages skip the recorded clip', () => withVoices([english, vietnamese], async (spoken) => {
  setSpeechClips([speechClipId('Xin chào')]);
  setDeviceVoiceOnly(true);
  try {
    assert.equal(await speakWithVietnameseVoice({ text: 'Xin chào' }), true);
    assert.equal(spoken[0].voice, vietnamese);
  } finally {
    setDeviceVoiceOnly(false);
    setSpeechClips([]);
  }
}));

test('same words share a clip, a question does not', () => {
  assert.equal(speechClipId('Xin chào!'), speechClipId('xin chào'));
  assert.notEqual(speechClipId('Bạn khỏe?'), speechClipId('Bạn khỏe'));
  assert.notEqual(speechClipId('ma'), speechClipId('má'));
});

test('plays the recorded clip without any device voice, and stopping ends it once', () => withVoices([english], async (spoken) => {
  const played = [];
  let paused = 0;
  let ended = 0;
  const previous = globalThis.Audio;
  globalThis.Audio = class { constructor(url) { this.url = url; } async play() { played.push(this.url); } pause() { paused += 1; } };
  setSpeechClips([speechClipId('Xin chào')]);
  try {
    assert.equal(await speakWithVietnameseVoice({ text: 'Xin chào', rate: 1, onend: () => { ended += 1; } }), true);
    assert.deepEqual(played, [speechClipUrl('Xin chào')]);
    assert.equal(spoken.length, 0);
    stopVietnameseSpeech();
    stopVietnameseSpeech();
    assert.equal(paused, 1);
    assert.equal(ended, 1);
  } finally {
    setSpeechClips([]);
    globalThis.Audio = previous;
  }
}));
