/**
 * Hiển thị văn bản có định dạng đơn giản (in đậm **…**, tiêu đề, xuống dòng) không dùng HTML.
 */
import { Fragment } from 'react';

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
  return <div className="rich-text">{String(text).split(/\n\s*\n/).map((block, index) => {
    if (/^#{1,3}\s/.test(block)) return <h2 id={headingPrefix ? `${headingPrefix}-${index}` : undefined} key={index}>{inline(block.replace(/^#{1,3}\s+/, ''))}</h2>;
    if (/^-{3,}$/.test(block.trim())) return <hr key={index} />;
    return <p className="preserve-lines" key={index}>{inline(block)}</p>;
  })}</div>;
}
