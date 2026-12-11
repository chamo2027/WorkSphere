import {
  PRIORITY_STYLES,
  PROJECT_STATUS_STYLES,
  TASK_STATUS_STYLES,
} from '../utils/formatters';

export function StatusBadge({ status, type = 'task' }) {
  const map = type === 'project' ? PROJECT_STATUS_STYLES : TASK_STATUS_STYLES;
  const style = map[status] || 'bg-slate-100 text-slate-700 ring-slate-200';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${style}`}
    >
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const style = PRIORITY_STYLES[priority] || 'bg-slate-100 text-slate-700 ring-slate-200';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${style}`}
    >
      {priority}
    </span>
  );
}
