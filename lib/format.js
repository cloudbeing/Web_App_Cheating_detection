export function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const m = Math.floor(s / 60);
  return m ? `${m}m ${s % 60}s` : `${s}s`;
}

export function formatWhen(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Karachi',
  });
}

const LABELS = {
  login: 'Logged in',
  seed: 'Demo data created',
  create_course: 'Course created',
  create_quiz: 'Quiz created',
  update_quiz: 'Quiz settings changed',
  submit_attempt: 'Attempt handed in',
  run_detection: 'Copy check run',
  flag_confirmed: 'Pair confirmed as copying',
  flag_dismissed: 'Pair dismissed',
  flag_pending: 'Pair reopened',
  appeal_created: 'Student challenged the decision',
  appeal_accepted: 'Challenge accepted, pair cleared',
  appeal_rejected: 'Challenge rejected',
};

export const FLAG_STATUS = {
  pending: 'waiting for review',
  confirmed: 'copying confirmed',
  dismissed: 'cleared',
};

export const APPEAL_STATUS = {
  open: 'challenge waiting',
  accepted: 'challenge accepted',
  rejected: 'challenge rejected',
};

export const ROLE_LABEL = { teacher: 'Teacher', student: 'Student', admin: 'Exam office' };

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function describeAudit(e) {
  const label = LABELS[e.action] || e.action;
  const d = e.details || {};
  if (e.action === 'run_detection' && d.pairsChecked !== undefined) {
    return `${label}: ${d.pairsChecked} pairs, ${d.pairsFlagged} flagged`;
  }
  if (e.entity && e.entity_id) return `${label} (${e.entity} ${e.entity_id})`;
  return label;
}
