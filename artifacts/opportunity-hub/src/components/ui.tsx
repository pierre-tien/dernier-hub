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
    <div className="mx-auto w-full max-w-2xl">
      <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-700">
        <span>{label}</span>
        <span>
          Étape {current} / {total}
          {remaining > 0 && ` · ${remaining} restante${remaining > 1 ? 's' : ''}`}
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{
            width: `${pct}%`,
            background:
              'linear-gradient(90deg, var(--oh-primary, #059669), var(--oh-accent, #F59E0B))',
          }}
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
      className="flex w-full items-center justify-between gap-4 rounded-2xl border-2 border-slate-200 bg-white p-4 text-left transition-all hover:border-emerald-400"
    >
      <span>
        <span className="block text-sm font-bold text-slate-900">{label}</span>
        {description && (
          <span className="mt-0.5 block text-xs font-medium text-slate-600">{description}</span>
        )}
      </span>
      <span
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${
          checked ? '' : 'bg-slate-300'
        }`}
        style={checked ? { backgroundColor: 'var(--oh-primary, #059669)' } : undefined}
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
    <span
      className="animate-pop absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full text-white"
      style={{ backgroundColor: 'var(--oh-primary, #059669)' }}
    >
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
    <div className="animate-rise mx-auto w-full max-w-3xl">
      <div className="float-card p-6 sm:p-9">
        <div className="mb-7 flex items-start gap-4">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg"
            style={{
              background:
                'linear-gradient(135deg, var(--oh-primary, #059669), #047857)',
            }}
          >
            {icon}
          </div>
          <div>
            <p
              className="text-xs font-extrabold uppercase tracking-wider"
              style={{ color: 'var(--oh-primary, #059669)' }}
            >
              {title}
            </p>
            <h2 className="mt-1 text-xl font-extrabold leading-tight text-slate-950 sm:text-2xl">
              {question}
            </h2>
            {hint && <p className="mt-2 text-sm font-medium text-slate-600">{hint}</p>}
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
