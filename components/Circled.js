// A similarity score as a ring. value is 0..1, shown as a percentage out of 100.
export default function Circled({ value, big = false }) {
  const known = value !== null && value !== undefined;
  const pct = known ? Math.round(Number(value) * 100) : null;
  const level = !known ? 'none' : pct >= 75 ? 'high' : pct >= 50 ? 'mid' : 'low';
  return (
    <span
      className={`ring ring-${level}${big ? ' ring-big' : ''}`}
      style={{ '--p': known ? pct : 0 }}
      role="img"
      aria-label={known ? `${pct} out of 100 similar` : 'No score'}
    >
      <span className="ring-num">{known ? pct : '?'}</span>
    </span>
  );
}
