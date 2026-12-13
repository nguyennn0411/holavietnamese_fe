# Vietnamese alphabet reference

The page also includes an interactive initial × final pronunciation chart inspired by [VietSyllables](https://vietsyllables.com/). It shows a curated set of recorded syllables, lets learners filter final groups and select tones, and plays the selected tones in sequence. Chart audio is requested from the VietSyllables asset host only when a cell is clicked. When that host is unavailable or blocks playback, the browser's Vietnamese speech synthesis reads the syllable instead. The synthesis voice and accent depend on the learner's device, and the two audio sources can sound different. Stop and Replay control both playback paths.

`/alphabet` is a public, standalone listening reference linked from the learner navigation and course catalog. It has 29 letter tiles, 12 vowel-letter tiles, 17 consonant-letter tiles, 11 common consonant spelling groups and six tones. Repeated letters in the vowel and consonant sections use the same pronunciation mapping. No enrollment or lesson progress is required.

The letter, consonant-group and tone tiles play the 46 bundled WAV files in `public/media/alphabet` (synthesized once with a Vietnamese voice) through the same player as the chart, because the VietSyllables host refuses requests from our site. If a file cannot be played, the browser's Vietnamese speech synthesis is used instead. Example words in `alphabet.json` are metadata and are not played. The WAV files can be regenerated with the script below.

- Regenerate: `python scripts/speech/render_speech.py <voice.onnx> alphabet` (see the header of that script).
- Words, sentences and chart syllables play MP3 clips in `public/assets/speech/v1`, listed in `scripts/speech/texts.json` and indexed by `src/utils/speechClips.json`. `src/utils/speech.js` picks the clip by text and otherwise uses the device's Vietnamese voice.
- Voice: Piper `vi_VN-vais1000-medium`, trained on the [VAIS-1000 corpus](https://ieee-dataport.org/documents/vais-1000-vietnamese-speech-synthesis-corpus), CC BY 4.0. Keep the credit on the page.
- Verify inventory, WAV structure, duration and non-silent PCM: `node scripts/verify-alphabet.mjs`.
- Set `ALPHABET_BASE_URL=http://localhost:5173` to also verify that every public URL serves the exact recording.
- Build: `npm run build`.

Reference for the 29-letter inventory: [Vietnamese Ministry of Education teaching-material specification](https://moet.gov.vn/content/vanban/Lists/VBDT/Attachments/1560/1.Danh%20m%E1%BB%A5c%20TBDH%20Ti%E1%BA%BFng%20Vi%E1%BB%87t_%20Ti%E1%BB%83u%20h%E1%BB%8Dc_16.09.pdf). Layout follows the user's supplied reference image.
