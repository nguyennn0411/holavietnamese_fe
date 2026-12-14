/**
 * Phát âm âm tiết tiếng Việt bằng file audio từ VietSyllables.
 */
import { stopVietnameseSpeech, speechClipUrl, speakWithVietnameseVoice, vietnameseVoiceMissingMessage } from "@/utils/speech";
import { useEffect, useRef, useState } from "react";
import { getStoredAudioSpeed } from "@/features/account/services/userSettingsService";

export const VIETSYLLABLES_ASSET_HOST = "https://assets.vietsyllables.com";
export const VIETSYLLABLES_VOICE = "vb_northern_hn_female_nh";

// The VietSyllables player resolves audio as:
// asset host / voice / initial / final_tone.mp3.
export function getVietSyllablesAudioUrl(initial, final, toneId) {
  const safeInitial = initial || "∅";
  return `${VIETSYLLABLES_ASSET_HOST}/${VIETSYLLABLES_VOICE}/${encodeURIComponent(safeInitial)}/${encodeURIComponent(final)}_${encodeURIComponent(toneId)}.mp3`;
}

const toneMarks = { grave: "\u0300", acute: "\u0301", hook: "\u0309", tilde: "\u0303", dot: "\u0323" };

let activePlayer = null;
const unavailableUrls = new Set();

// Ghép dấu thanh vào một từ.
export function withTone(word, tone) {
  if (tone === "none") return word;
  const chars = Array.from(word);
  const vowels = chars.map((char, index) => /[aăâeêioôơuưy]/u.test(char) ? index : -1).filter((index) => index >= 0);
  if (!vowels.length) return word;
  let index = vowels.find((position) => /[ăâêôơ]/u.test(chars[position]));
  if (index === undefined) index = vowels.find((position) => chars[position] === "ư" && !vowels.some((other) => chars[other] === "ơ"));
  if (index === undefined) index = vowels[0];
  if (vowels.length > 1 && /[oqu]/u.test(chars[vowels[0]]) && /[aeêiy]/u.test(chars[vowels[1]])) index = vowels[1];
  chars[index] = (chars[index] + toneMarks[tone]).normalize("NFC");
  return chars.join("");
}

// Letter, consonant-group and tone tiles play the recordings bundled with the app.
// The VietSyllables host refuses requests from our site.
export function entriesForTile(item, group) {
  return [{
    ...item, group, key: `${group}-${item.id}`,
    syllable: item.reading, spoken: item.reading,
    url: `/media/alphabet/${encodeURIComponent(item.id)}.wav?v=2`,
  }];
}

// Hook phát âm (một audio tại một thời điểm).
export function usePronunciationPlayer() {
  const idRef = useRef(Symbol("pronunciation-player"));
  const audioRef = useRef(null);
  const requestRef = useRef(0);
  const queueRef = useRef([]);
  const [current, setCurrent] = useState(null);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");

  function cancel() {
    requestRef.current += 1;
    audioRef.current?.pause();
    stopVietnameseSpeech();
    setStatus("idle");
  }

  function stop() {
    cancel();
    if (activePlayer?.id === idRef.current) activePlayer = null;
  }

  useEffect(() => () => {
    const wasActive = activePlayer?.id === idRef.current;
    if (wasActive) activePlayer = null;
    requestRef.current += 1;
    audioRef.current?.pause();
    if (wasActive) stopVietnameseSpeech();
  }, []);

  function playQueue(queue, index = 0, token) {
    if (!queue.length) return;
    if (token === undefined) {
      if (activePlayer?.id !== idRef.current) activePlayer?.cancel();
      activePlayer = { id: idRef.current, cancel };
      queueRef.current = queue;
    }
    const request = token ?? ++requestRef.current;
    audioRef.current?.pause();
    stopVietnameseSpeech();
    const entry = queue[index];
    // Alone, "i" and "y" are recorded as letter names ("i ngắn", "i dài"); the chart needs the vowel.
    const toned = withTone(entry.syllable === "y" ? "i" : entry.syllable, entry.toneId);
    const spoken = entry.spoken || (toned === "i" ? "âm i" : toned);
    // Our own recordings first; the VietSyllables host is only asked for syllables we lack.
    const url = entry.url?.startsWith("/") ? entry.url : speechClipUrl(spoken) || entry.url;
    const audio = url ? new Audio(url) : null;
    if (audio) {
      audio.playbackRate = getStoredAudioSpeed();
    }
    audioRef.current = audio;
    setCurrent({ ...entry, index: index + 1, total: queue.length });
    setStatus("loading");
    setError("");
    let fallbackStarted = false;
    const next = () => {
      if (request !== requestRef.current) return;
      if (index + 1 < queue.length) playQueue(queue, index + 1, request);
      else {
        setStatus("idle");
        if (activePlayer?.id === idRef.current) activePlayer = null;
      }
    };
    const fail = () => {
      if (request !== requestRef.current || fallbackStarted) return;
      fallbackStarted = true;
      if (url) unavailableUrls.add(url);
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
        setStatus("error");
        setError("Không tải được âm mẫu và trình duyệt không hỗ trợ giọng đọc dự phòng.");
        return;
      }
      const utterance = new SpeechSynthesisUtterance(spoken);
      utterance.lang = "vi-VN";
      utterance.rate = getStoredAudioSpeed();
      utterance.onstart = () => {
        if (request === requestRef.current) {
          setCurrent({ ...entry, index: index + 1, total: queue.length, fallback: true });
          setStatus("playing");
        }
      };
      utterance.onend = next;
      utterance.onerror = () => {
        if (request === requestRef.current) {
          setStatus("error");
          setError("Không phát được âm thanh. Hãy thử lại hoặc dùng trình duyệt có giọng tiếng Việt.");
        }
      };
      speakWithVietnameseVoice(utterance, {
        onUnavailable: () => {
          if (request !== requestRef.current) return;
          setStatus("error");
          setError(vietnameseVoiceMissingMessage());
        },
      });
    };
    if (audio) {
      audio.onplaying = () => {
        if (request === requestRef.current) setStatus("playing");
      };
      audio.onerror = fail;
      audio.onended = next;
    }
    if (!audio || unavailableUrls.has(url)) fail();
    else audio.play().catch(fail);
  }

  return { current, status, error, setError, playQueue, stop, queueRef };
}
