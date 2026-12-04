import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

interface ProgressBarProps {
  current: number;
  total: number;
  label: string;
}

export function ProgressBar({ current, total, label }: ProgressBarProps) {
  const pct = Math.round((current / total) * 100);
  const remaining = total - current;
  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-2">
        <span>{label}</span>
        <span>
          Étape {current} / {total}
          {remaining > 0 && ` · ${remaining} restante${remaining > 1 ? 's' : ''}`}
        </span>
      </div>
      <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white/80 p-4 text-left transition-all hover:border-emerald-300"
    >
      <span>
        <span className="block text-sm font-semibold text-slate-800">{label}</span>
        {description && (
          <span className="mt-0.5 block text-xs text-slate-500">{description}</span>
        )}
      </span>
      <span
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${
          checked ? 'bg-emerald-500' : 'bg-slate-300'
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-200 ${
            checked ? 'left-[22px]' : 'left-0.5'
          }`}
        />
      </span>
    </button>
  );
}

export function SelectedBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="animate-pop absolute top-2.5 right-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white">
      <Check size={12} strokeWidth={3} />
    </span>
  );
}

export function SectionShell({
  title,
  question,
  hint,
  icon,
  children,
}: {
  title: string;
  question: string;
  hint?: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="animate-rise w-full max-w-3xl mx-auto">
      <div className="float-card p-6 sm:p-9">
        <div className="flex items-start gap-4 mb-7">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-500/30">
            {icon}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
              {title}
            </p>
            <h2 className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 leading-tight">
              {question}
            </h2>
            {hint && <p className="mt-2 text-sm text-slate-500">{hint}</p>}
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
