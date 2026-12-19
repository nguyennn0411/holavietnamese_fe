/**
 * Hiển thị văn bản có định dạng đơn giản (in đậm **…**, tiêu đề, xuống dòng) không dùng HTML.
 */
import { Fragment } from 'react';

const NAMED_ENTITIES = {
  '&amp;': '&',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&ndash;': '–',
  '&mdash;': '—',
  '&hellip;': '…',
};

// Giải mã các HTML entity văn bản phổ biến (kể cả trường hợp bị mã hóa kép như &amp;amp;)
// một cách an toàn mà không parse HTML (tránh XSS).
export function decodeCommonHtmlEntities(value = '') {
  let result = String(value);
  for (let pass = 0; pass < 2; pass += 1) {
    const next = result.replace(/&(amp|quot|apos|nbsp|ndash|mdash|hellip|#39|#x27);/gi, (match) => (
      NAMED_ENTITIES[match.toLowerCase()] ?? match
    ));
    if (next === result) break;
    result = next;
  }
  return result;
}

// Xử lý định dạng trong một dòng (in đậm).
function inline(text) {
  const links = text.split(/(\[[^\]\n]+\]\(https?:\/\/[^\s]+\))/g);
  if (links.length > 1) return links.map((part, index) => {
    const match = part.match(/^\[([^\]\n]+)\]\((https?:\/\/[^\s]+)\)$/);
    return match ? <a key={index} href={match[2]} target="_blank" rel="noopener noreferrer">{match[1]}</a> : <Fragment key={index}>{inline(part)}</Fragment>;
  });
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, index) => part.startsWith('**') ? <strong key={index}>{part.slice(2, -2)}</strong> : part.startsWith('*') ? <em key={index}>{part.slice(1, -1)}</em> : <Fragment key={index}>{part}</Fragment>);
}
export function RichText({ text = '', headingPrefix }) {
  const normalized = decodeCommonHtmlEntities(text);
  return <div className="rich-text">{normalized.split(/\n\s*\n/).map((block, index) => {
    if (/^#{1,3}\s/.test(block)) return <h2 id={headingPrefix ? `${headingPrefix}-${index}` : undefined} key={index}>{inline(block.replace(/^#{1,3}\s+/, ''))}</h2>;
    if (/^-{3,}$/.test(block.trim())) return <hr key={index} />;
    return <p className="preserve-lines" key={index}>{inline(block)}</p>;
  })}</div>;
}
