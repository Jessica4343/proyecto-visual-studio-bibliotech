import React from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Database, X } from 'lucide-react';
import { cn } from '../../lib/utils';

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-biblio-900">{title}</h1>
        {description && <p className="text-sm text-slate-600 mt-1">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('rounded-2xl border border-slate-200 bg-white shadow-card', className)}>
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sublabel,
  icon,
  tone = 'blue',
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.ReactNode;
  tone?: 'blue' | 'navy' | 'emerald' | 'amber' | 'rose';
}) {
  const toneStyles = {
    blue: 'bg-sky-50 text-biblio-600 border-sky-100',
    navy: 'bg-biblio-50 text-biblio-900 border-biblio-100',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
    rose: 'bg-rose-50 text-rose-700 border-rose-100',
  };

  return (
    <Card className="p-5 flex items-start justify-between gap-4 hover:shadow-soft transition-shadow">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <p className="text-2xl font-bold text-biblio-900 mt-1.5">{value}</p>
        {sublabel && <p className="text-xs text-slate-500 mt-1">{sublabel}</p>}
      </div>
      <div className={cn('p-3 rounded-xl border shrink-0', toneStyles[tone])}>{icon}</div>
    </Card>
  );
}

export function StatusBadge({
  label,
  variant = 'neutral',
}: {
  label: string;
  variant?: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
}) {
  const styles = {
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    warning: 'bg-amber-50 text-amber-700 border-amber-200',
    danger: 'bg-rose-50 text-rose-700 border-rose-200',
    info: 'bg-sky-50 text-biblio-700 border-sky-200',
    neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        styles[variant]
      )}
    >
      {label}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-biblio-950/50 backdrop-blur-xs p-4 overflow-y-auto">
      <div
        className={cn(
          'relative w-full rounded-2xl bg-white shadow-soft-lg border border-slate-200 my-8 overflow-hidden',
          maxWidth
        )}
      >
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/70">
          <div>
            <h2 className="text-lg font-bold text-biblio-900">{title}</h2>
            {subtitle && <p className="text-xs text-slate-600 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            aria-label="Cerrar ventana"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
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
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      <div className="rounded-2xl bg-sky-50 p-4 text-biblio-600 mb-3">{icon}</div>
      <h3 className="text-base font-semibold text-biblio-900">{title}</h3>
      <p className="text-sm text-slate-500 max-w-md mt-1">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
      <span className="text-slate-600">
        Página <strong className="text-biblio-900">{page}</strong> de{' '}
        <strong className="text-biblio-900">{totalPages}</strong>
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" /> Anterior
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          Siguiente <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function SupabaseSetupNotice() {
  return (
    <Card className="p-6 border-amber-200 bg-amber-50/70 max-w-3xl mx-auto my-8">
      <div className="flex items-start gap-4">
        <div className="rounded-xl bg-amber-100 p-3 text-amber-700 shrink-0">
          <Database className="h-6 w-6" />
        </div>
        <div className="space-y-2 text-sm text-slate-700">
          <div className="flex items-center gap-2 font-bold text-amber-900 text-base">
            <AlertTriangle className="h-5 w-5" />
            Configuración de Supabase pendiente
          </div>
          <p>
            BiblioGest requiere una conexión activa a PostgreSQL y Supabase Auth (no utiliza datos
            simulados). Para activar todas las operaciones en tiempo real:
          </p>
          <ol className="list-decimal list-inside space-y-1 text-xs sm:text-sm">
            <li>
              Crea o abre tu proyecto en <strong>Supabase</strong> y ejecuta en el SQL Editor las
              migraciones <code className="bg-white px-1.5 py-0.5 rounded border">supabase/migrations/20261201000100_bibliogest_schema.sql</code> y{' '}
              <code className="bg-white px-1.5 py-0.5 rounded border">20261201000200_bibliogest_rls_and_rpcs.sql</code>.
            </li>
            <li>
              Ejecuta <code className="bg-white px-1.5 py-0.5 rounded border">supabase/seed.sql</code> para cargar los datos iniciales de prueba.
            </li>
            <li>
              Completa <code className="bg-white px-1.5 py-0.5 rounded border">VITE_SUPABASE_URL</code> y{' '}
              <code className="bg-white px-1.5 py-0.5 rounded border">VITE_SUPABASE_ANON_KEY</code> en tu archivo{' '}
              <code className="bg-white px-1.5 py-0.5 rounded border">.env</code> y reinicia Vite.
            </li>
          </ol>
        </div>
      </div>
    </Card>
  );
}
