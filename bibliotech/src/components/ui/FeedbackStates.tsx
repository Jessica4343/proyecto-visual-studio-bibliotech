import React from 'react';
import { Inbox, AlertCircle } from 'lucide-react';

export function LoadingState({ message = 'Cargando información...' }: { message?: string }) {
  return (
    <div className="card flex flex-col items-center justify-center gap-3 p-12 text-center" role="status">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-biblio-primary/20 border-t-biblio-primary" />
      <p className="text-sm font-medium text-biblio-muted">{message}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center justify-center gap-2 p-12 text-center">
      <div className="rounded-full bg-biblio-bg p-3 text-biblio-muted">
        <Inbox className="h-7 w-7" />
      </div>
      <h3 className="mt-1 text-base font-semibold text-biblio-ink">{title}</h3>
      <p className="max-w-md text-sm text-biblio-muted">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
    >
      <div className="flex items-center gap-2.5">
        <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="rounded-lg bg-red-100 px-3 py-1 text-xs font-semibold text-red-900 hover:bg-red-200">
          Reintentar
        </button>
      )}
    </div>
  );
}
