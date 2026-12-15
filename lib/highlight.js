// Finds words that appear in both answers, for the yellow highlighter.
const STOP = new Set(['a', 'an', 'the', 'is', 'are', 'of', 'to', 'in', 'on', 'it', 'and', 'or', 'be', 'as', 'at', 'by']);

export const normWord = (w) => w.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

export function sharedWords(a, b) {
  const words = (t) => new Set(String(t || '').split(/\s+/).map(normWord).filter((w) => w && !STOP.has(w)));
  const wa = words(a);
  const wb = words(b);
  return new Set([...wa].filter((w) => wb.has(w)));
}
