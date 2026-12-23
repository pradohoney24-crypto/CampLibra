import React from 'react';

type StatusTone =
  | 'Available'
  | 'Borrowed'
  | 'Returned'
  | 'Overdue'
  | 'Active'
  | 'Inactive';

const STATUS_STYLES: Record<StatusTone, string> = {
  Available:
    'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Borrowed:
    'bg-amber-50 text-amber-800 border border-amber-200',
  Returned:
    'bg-slate-100 text-slate-700 border border-slate-200',
  Overdue:
    'bg-red-50 text-red-700 border border-red-200',
  Active:
    'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Inactive:
    'bg-slate-100 text-slate-600 border border-slate-200',
};

interface StatusBadgeProps {
  status: StatusTone;
  label?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, label }) => {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${STATUS_STYLES[status]}`}
    >
      {label ?? status}
    </span>
  );
};
