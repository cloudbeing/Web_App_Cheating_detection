import Link from 'next/link';
import Sheet from '@/components/Sheet';
import { requireRole } from '@/lib/auth';
import { adminOverview, listAudit } from '@/lib/data';
import { formatWhen, describeAudit } from '@/lib/format';
import { ADMIN_LINKS } from '@/lib/nav';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Exam office' };

export default async function AdminPage() {
  const session = requireRole('admin');
  const [{ roles, quizzes }, audit] = await Promise.all([adminOverview(), listAudit(100)]);
  return (
    <Sheet session={session} links={ADMIN_LINKS}>
      <h1>Exam office</h1>
      <p className="lead">{roles.map((r) => `${r.n} ${r.role}${r.n === 1 ? '' : 's'}`).join(' · ')}</p>

      <section className="block">
        <h2>All quizzes</h2>
        <ul className="ruled">
          {quizzes.map((q) => (
            <li key={q.id} className="row">
              {q.pending_flags + q.open_appeals > 0 && <span className="mark mark-alert">{q.pending_flags + q.open_appeals}</span>}
              <Link href={`/teacher/quiz/${q.id}`} className="row-title">{q.title}</Link>
              <span className="meta">
                {q.course_code} · {q.teacher_name} · {q.submitted} handed in · {q.confirmed_flags} confirmed
                {q.open_appeals > 0 && <span className="pen"> · {q.open_appeals} challenged</span>}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="block">
        <h2>Audit log</h2>
        <ul className="ruled small">
          {audit.map((e) => (
            <li key={e.id} className="row">
              <span className="row-title">{describeAudit(e)}</span>
              <span className="meta">{e.actor_name || 'system'} ({e.actor_role || '-'}) · {formatWhen(e.created_at)}</span>
            </li>
          ))}
        </ul>
      </section>
    </Sheet>
  );
}
