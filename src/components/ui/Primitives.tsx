import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Info,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import type { ToastMessage } from '../../types/inventory';

export type BadgeVariant =
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral'
  | 'in'
  | 'out'
  | 'transfer';

export function StatusBadge({
  variant,
  label,
}: {
  variant: BadgeVariant;
  label: string;
}) {
  const styles: Record<BadgeVariant, string> = {
    success: 'bg-[#16A34A]/10 text-[#15803D] border-[#16A34A]/25',
    warning: 'bg-[#F59E0B]/12 text-[#B45309] border-[#F59E0B]/30',
    danger: 'bg-[#DC2626]/10 text-[#B91C1C] border-[#DC2626]/25',
    info: 'bg-[#2563EB]/10 text-[#1D4ED8] border-[#2563EB]/25',
    neutral: 'bg-slate-100 text-[#64748B] border-slate-200',
    in: 'bg-[#16A34A]/10 text-[#15803D] border-[#16A34A]/25',
    out: 'bg-[#DC2626]/10 text-[#B91C1C] border-[#DC2626]/25',
    transfer: 'bg-[#2563EB]/10 text-[#1D4ED8] border-[#2563EB]/25',
  };

  const icons: Record<BadgeVariant, React.ReactNode> = {
    success: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    warning: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
    danger: <XCircle className="w-3.5 h-3.5 shrink-0" />,
    info: <Clock className="w-3.5 h-3.5 shrink-0" />,
    neutral: <Info className="w-3.5 h-3.5 shrink-0" />,
    in: <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />,
    out: <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />,
    transfer: <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />,
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${styles[variant]}`}
    >
      {icons[variant]}
      <span>{label}</span>
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-xl',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14243A]/45 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidthClass} bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden animate-modal-in`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 bg-slate-50/70">
          <div>
            <h3 className="text-base font-semibold text-[#1E293B]">{title}</h3>
            {subtitle && <p className="text-xs text-[#64748B] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#1E293B] hover:bg-slate-200/70 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 max-h-[82vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  variant = 'primary',
  loading = false,
  details,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  variant?: 'primary' | 'danger' | 'success';
  loading?: boolean;
  details?: Array<{ label: string; value: string }>;
}) {
  const btnColors = {
    primary: 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white',
    danger: 'bg-[#DC2626] hover:bg-[#B91C1C] text-white',
    success: 'bg-[#16A34A] hover:bg-[#15803D] text-white',
  };

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidthClass="max-w-md">
      <p className="text-sm text-[#64748B] leading-relaxed">{description}</p>
      {details && details.length > 0 && (
        <div className="mt-4 bg-[#F5F7FB] border border-slate-200 rounded-lg divide-y divide-slate-200">
          {details.map((d) => (
            <div key={d.label} className="flex items-center justify-between gap-4 px-3.5 py-2 text-xs">
              <span className="text-[#64748B]">{d.label}</span>
              <span className="font-medium text-[#1E293B] text-right tabular-nums">{d.value}</span>
            </div>
          ))}
        </div>
      )}
      <div className="flex items-center justify-end gap-3 mt-6">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="px-4 py-2 text-sm font-medium text-[#1E293B] bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap ${btnColors[variant]}`}
        >
          {loading ? 'Processing...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
  badgeText?: string;
}

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = 'Select an option...',
  searchPlaceholder = 'Search...',
  disabled = false,
}: {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [queryText, setQueryText] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(q)) ||
        opt.value.toLowerCase().includes(q),
    );
  }, [options, queryText]);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-left text-sm text-[#1E293B] hover:border-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 focus-visible:border-[#2563EB] transition-colors disabled:bg-slate-50 disabled:text-slate-400"
      >
        <div className="min-w-0 flex-1">
          {selected ? (
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-medium">{selected.label}</span>
              {selected.badgeText && (
                <span className="text-xs font-mono text-[#64748B] shrink-0">
                  {selected.badgeText}
                </span>
              )}
            </div>
          ) : (
            <span className="text-[#64748B]">{placeholder}</span>
          )}
        </div>
        <ChevronDown
          className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute z-40 mt-1.5 w-full bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden animate-modal-in">
          <div className="p-2 border-b border-slate-100 bg-slate-50/70">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder={searchPlaceholder}
                autoFocus
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <div className="px-3.5 py-4 text-xs text-center text-[#64748B]">
                No matching options found
              </div>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      setQueryText('');
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm transition-colors ${
                      isSelected ? 'bg-[#2563EB]/8 text-[#2563EB]' : 'hover:bg-slate-50 text-[#1E293B]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{opt.label}</p>
                      {opt.sublabel && (
                        <p className="text-xs text-[#64748B] truncate mt-0.5">{opt.sublabel}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {opt.badgeText && (
                        <span className="text-xs font-mono text-[#64748B] tabular-nums">
                          {opt.badgeText}
                        </span>
                      )}
                      {isSelected && <Check className="w-4 h-4 text-[#2563EB]" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  const styles = {
    success: 'border-[#16A34A]/30 bg-white',
    error: 'border-[#DC2626]/30 bg-white',
    warning: 'border-[#F59E0B]/30 bg-white',
    info: 'border-[#2563EB]/30 bg-white',
  };

  const icons = {
    success: <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />,
    error: <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />,
    warning: <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />,
    info: <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />,
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-lg animate-modal-in ${styles[toast.type]}`}
        >
          {icons[toast.type]}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-[#1E293B]">{toast.title}</p>
            {toast.description && (
              <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">{toast.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            className="text-[#64748B] hover:text-[#1E293B] p-0.5 rounded"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center flex flex-col items-center justify-center">
      <div className="w-11 h-11 rounded-lg bg-[#F5F7FB] border border-slate-200 text-[#64748B] flex items-center justify-center mb-3.5">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-[#1E293B]">{title}</h3>
      <p className="text-xs text-[#64748B] max-w-md mt-1 leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="h-11 bg-slate-50 border-b border-slate-200 px-4 flex items-center gap-4">
        <div className="h-3 w-24 bg-slate-200 rounded animate-pulse" />
        <div className="h-3 w-40 bg-slate-200 rounded animate-pulse" />
        <div className="h-3 w-28 bg-slate-200 rounded animate-pulse ml-auto" />
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="h-11 px-4 flex items-center gap-4">
            <div className="h-3 w-20 bg-slate-100 rounded animate-pulse" />
            <div className="h-3 w-48 bg-slate-100 rounded animate-pulse" />
            <div className="h-3 w-24 bg-slate-100 rounded animate-pulse ml-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}
