import { normWord } from '@/lib/highlight';

// Renders text with shared words marked in yellow highlighter.
export default function Highlighted({ text, shared }) {
  if (!text) return <span className="blank">No answer</span>;
  const parts = String(text).split(/(\s+)/);
  return (
    <>
      {parts.map((p, i) =>
        shared.has(normWord(p)) ? <mark key={i} className="hl">{p}</mark> : <span key={i}>{p}</span>
      )}
    </>
  );
}
