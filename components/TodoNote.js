// Shown wherever a function in lib/queries.js still throws TodoError.
export default function TodoNote({ fn }) {
  return (
    <p className="todo-note">
      Query not written yet: <code>{fn}</code> in lib/queries.js.
    </p>
  );
}
