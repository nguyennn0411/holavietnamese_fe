import test from 'node:test';
import assert from 'node:assert/strict';

import { readdirSync, readFileSync } from 'node:fs';
import {
  pickVietnameseVoice, setSpeechClips, speakWithVietnameseVoice, speechClipId, speechClipUrl, stopVietnameseSpeech, toSpokenVietnamese,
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

function withServer(respond, run) {
  const names = ['Audio', 'fetch', 'localStorage'];
  const saved = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
  const calls = { requests: [], players: [] };
  const set = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  set('localStorage', { getItem: (key) => (key === 'token' ? 'jwt' : null) });
  set('Audio', class { constructor(src) { this.src = src; calls.players.push(this); } async play() { this.played = this.src; } pause() { this.paused = true; } });
  set('fetch', (url, options) => { calls.requests.push({ url, ...options }); return respond(options); });
  return run(calls).finally(() => names.forEach((name, i) => {
    if (saved[i]) Object.defineProperty(globalThis, name, saved[i]);
    else delete globalThis[name];
  }));
}

test('text without a clip is read by the server voice', () => withVoices([vietnamese], (spoken) => withServer(
  async () => new Response(new Uint8Array([1, 2, 3])),
  async ({ requests, players }) => {
    let ended = 0;
    assert.equal(await speakWithVietnameseVoice({ text: '**Rùa** biển đẹp quá!', rate: 0.7, onend: () => { ended += 1; } }), true);
    assert.match(requests[0].url, /\/api\/ai\/speech$/);
    assert.equal(requests[0].headers.Authorization, 'Bearer jwt');
    assert.deepEqual(JSON.parse(requests[0].body), { text: 'Rùa biển đẹp quá!' });
    assert.match(players[0].played, /^blob:/);
    assert.equal(players[0].playbackRate, 0.7);
    assert.equal(spoken.length, 0);
    players[0].onended();
    assert.equal(ended, 1);
  },
)));

test('stopping while the server is still reading plays nothing', () => withVoices([vietnamese], (spoken) => withServer(
  ({ signal }) => new Promise((resolve, reject) => { signal.addEventListener('abort', () => reject(new Error('aborted'))); }),
  async ({ players }) => {
    let ended = 0;
    const speaking = speakWithVietnameseVoice({ text: 'Chưa thu âm', onend: () => { ended += 1; } });
    await Promise.resolve();
    stopVietnameseSpeech();
    assert.equal(await speaking, true);
    assert.doesNotMatch(players[0].played, /^blob:/);
    assert.equal(spoken.length, 0);
    assert.equal(ended, 1);
  },
)));

// Last: after a 503 the server is skipped for a while.
test('falls back to the device voice when the server voice is down, and stops asking for a while', () => withVoices([vietnamese], (spoken) => withServer(
  async () => new Response(null, { status: 503 }),
  async ({ requests }) => {
    assert.equal(await speakWithVietnameseVoice({ text: 'Câu thứ nhất' }), true);
    assert.equal(await speakWithVietnameseVoice({ text: 'Câu thứ hai' }), true);
    assert.equal(requests.length, 1);
    assert.equal(spoken.length, 2);
  },
)));
