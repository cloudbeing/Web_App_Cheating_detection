// A number circled by hand in red pen. value is 0..1, shown as a percentage.
export default function Circled({ value, big = false }) {
  const pct = value === null || value === undefined ? '?' : Math.round(Number(value) * 100);
  return <span className={big ? 'circled circled-big' : 'circled'}>{pct}</span>;
}
