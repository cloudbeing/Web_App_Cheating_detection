// Small caption naming the database object and SQL technique behind a section.
export default function SqlNote({ object, technique }) {
  return (
    <p className="sql-note">
      <code>{object}</code> · {technique}
    </p>
  );
}
