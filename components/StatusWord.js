import { FLAG_STATUS, APPEAL_STATUS } from '@/lib/format';

export function FlagStatus({ status }) {
  return <span className={`status status-${status}`}>{FLAG_STATUS[status] || status}</span>;
}

export function AppealStatus({ status }) {
  return <span className={`status appeal-${status}`}>{APPEAL_STATUS[status] || status}</span>;
}
