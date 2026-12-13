"""Render the recorded Vietnamese clips with Piper (voice vi_VN-vais1000-medium, CC BY 4.0).

  pip install piper-tts==1.9.1     (ffmpeg must be on PATH)
  python scripts/speech/render_speech.py <voice.onnx> clips      # new texts in texts.json only
  python scripts/speech/render_speech.py <voice.onnx> alphabet   # the 46 alphabet recordings
  python scripts/speech/render_speech.py <voice.onnx> index      # rewrite speechClips.json

The voice was trained on sentences and loses the tone of isolated words, so short texts are read
inside a carrier sentence and cut out at the pause before them. One-syllable clips are kept only
when their measured pitch moves the way the tone should.
"""
import json
import re
import subprocess
import sys
import unicodedata
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CLIPS = ROOT / 'public/assets/speech/v1'
ALPHABET = ROOT / 'public/media/alphabet'
INDEX = ROOT / 'src/utils/speechClips.json'
TEXTS = Path(__file__).with_name('texts.json')
TONES = {'\u0301': 'sac', '\u0300': 'huyen', '\u0309': 'hoi', '\u0303': 'nga', '\u0323': 'nang'}
FRAME = 0.01
CARRIERS = {True: ('Đây là chữ, ', 'Đọc là, ', 'Từ này là, ', 'Một từ khác; ', 'Đọc to lên nhé: ', 'Bắt đầu học, '), False: ('Từ này là, ', 'Đọc là, ', 'Một từ khác; ', 'Đọc to lên nhé: ', 'Bắt đầu học, ')}


def tone_of(word):
    return next((TONES[c] for c in unicodedata.normalize('NFD', word) if c in TONES), 'ngang')


def pitch(np, x, rate):
    size, hop, peak, out = int(rate * .04), int(rate * .02), abs(x).max(), []
    for i in range(0, len(x) - 2 * size, hop):
        a = x[i:i + size]
        if np.sqrt((a * a).mean()) < peak * .05:
            continue
        lags = range(rate // 400, rate // 80)
        q = [(a @ x[i + k:i + k + size]) / np.sqrt((a @ a) * (x[i + k:i + k + size] @ x[i + k:i + k + size]) + 1) for k in lags]
        best = max(q)
        k = next(j for j, z in enumerate(q) if z >= best - .03 and (j + 1 >= len(q) or z >= q[j + 1]))
        if best > .75:
            out.append(rate / lags[k])
    return out


def tone_ok(word, f):
    if len(f) < 4:
        return False
    start, end, low, high = f[0], f[-1], min(f), max(f)
    tone = tone_of(word)
    if tone == 'sac':
        # Before a final p/t/c/ch the rise is short.
        return end > low * (1.03 if re.search(r'(p|t|c|ch)$', word) else 1.12)
    if tone == 'nga':
        return end > low * 1.12
    if tone in ('huyen', 'hoi'):
        return min(f[f.index(high):]) < high * .88
    if tone == 'nang':
        return end < high * .9
    return high / low < 1.2


def main(voice_path, mode):
    if mode == 'index':
        ids = sorted(p.stem for p in CLIPS.glob('*.mp3'))
        INDEX.write_text(json.dumps(ids, separators=(',', ':')) + '\n', encoding='utf-8')
        print(len(ids), 'clips indexed')
        return
    import numpy as np
    from piper_tts import PiperVoice, SynthesisConfig
    voice = PiperVoice.load(voice_path)
    rate = voice.config.sample_rate

    def synth(text, pace):
        config = SynthesisConfig(length_scale=pace, noise_scale=.5, noise_w_scale=.333)
        return np.concatenate([c.audio_int16_array.astype(float) for c in voice.synthesize(text, syn_config=config)])

    def trim(x, after_pause):
        hop = int(rate * FRAME)
        level = np.array([np.sqrt((x[i:i + hop] ** 2).mean()) for i in range(0, len(x) - hop, hop)])
        loud = np.flatnonzero(level > level.max() * .03)
        first = loud[0]
        if after_pause:
            gaps = [(b - a, b) for a, b in zip(loud, loud[1:]) if b - a >= 10]
            if not gaps:
                return None
            first = max(gaps)[1]
        y = x[max(0, (first - 3) * hop):(loud[-1] + 6) * hop].copy()
        fade = int(rate * .015)
        y[:fade] *= np.linspace(0, 1, fade)
        y[-fade:] *= np.linspace(1, 0, fade)
        return y

    def render(text):
        """Return (samples, problem). problem is None when every check passed."""
        words = re.findall(r'[^\W\d_]+', text.lower())
        clean = re.sub(r'[\s.,!;:]+$', '', text)
        end = '' if clean.endswith('?') else '.'
        if len(words) > 2 or re.search(r'\d', text):
            y = trim(synth(clean + end, 1.5), False)
            rate_ok = len(y) / rate > .12 * len(words)
            return y, None if rate_ok else 'short'
        spare, problem = None, 'no-pause'
        for attempt in range(90):
            one = len(words) == 1
            y = trim(synth(CARRIERS[one][attempt // 5 % len(CARRIERS[one])] + clean.lower() + end, 1.5 if one else 1.7), True)
            if y is None:
                continue
            seconds = len(y) / rate
            # Syllables closed by p/t/c/ch are naturally short.
            shortest = .18 if one and re.search(r'(p|t|c|ch)$', clean.lower()) else .13 + .13 * len(words)
            if not shortest < seconds < .55 + .45 * len(words):
                problem = problem if spare is not None else 'length'
                continue
            if not one or tone_ok(words[0], pitch(np, y, rate)):
                return y, None
            if spare is None:
                spare, problem = y, 'tone'
        return (spare if spare is not None else trim(synth(clean + end, 1.5), False)), problem

    def pcm(x):
        x = x / abs(x).max() * 26000
        return np.concatenate([np.zeros(int(rate * .08)), x, np.zeros(int(rate * .12))]).astype(np.int16).tobytes()

    problems = []
    if mode == 'alphabet':
        data = json.loads((ROOT / 'src/features/alphabet/alphabet.json').read_text(encoding='utf-8'))
        done = {}
        for item in data['letters'] + data['consonantGroups'] + data['tones']:
            reading = item['reading']
            if reading not in done:
                y, problem = render(reading)
                done[reading] = pcm(y)
                if problem:
                    problems.append((reading, problem))
            with wave.open(str(ALPHABET / f"{item['id']}.wav"), 'wb') as out:
                out.setnchannels(1)
                out.setsampwidth(2)
                out.setframerate(rate)
                out.writeframes(done[reading])
    else:
        CLIPS.mkdir(parents=True, exist_ok=True)
        todo = [t for t in json.loads(TEXTS.read_text(encoding='utf-8')) if not (CLIPS / f"{t['id']}.mp3").exists()]
        print(len(todo), 'to render', flush=True)

        def encode(item, data):
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(rate), '-ac', '1', '-i', '-',
                            '-c:a', 'libmp3lame', '-b:a', '40k', str(CLIPS / f"{item['id']}.mp3")], input=data, check=True)

        with ThreadPoolExecutor(4) as pool:
            jobs = []
            for n, item in enumerate(todo, 1):
                y, problem = render(item.get('say', item['text']))
                jobs.append(pool.submit(encode, item, pcm(y)))
                if problem:
                    problems.append((item['text'], problem))
                if n % 250 == 0:
                    print(n, 'problems', len(problems), flush=True)
            for job in jobs:
                job.result()
    print('problems', len(problems))
    for text, problem in problems:
        print(problem, '|', text)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main(*sys.argv[1:3])
