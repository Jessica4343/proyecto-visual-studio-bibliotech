'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { AuditLog } from '@/types/models';
import { LoadingState, EmptyState, ErrorBanner } from '@/components/ui/FeedbackStates';

export default function AuditAdminPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/audit?limit=150');
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'No autorizado para ver auditoría');
        setLogs(data.items ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-biblio-navy p-2.5 text-biblio-sky">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-biblio-ink">Bitácora de Auditoría</h1>
          <p className="text-sm text-biblio-muted">Registro inmutable de operaciones críticas (solo Administradores).</p>
        </div>
      </div>

      {error && <ErrorBanner message={error} />}
      {loading ? (
        <LoadingState message="Cargando registros de auditoría..." />
      ) : logs.length === 0 ? (
        <EmptyState title="Sin eventos" description="Aún no existen registros en la bitácora." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-biblio-border text-xs">
            <thead className="bg-slate-50 text-left font-semibold uppercase tracking-wide text-biblio-muted">
              <tr>
                <th className="px-4 py-3">Fecha / Hora</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Acción</th>
                <th className="px-4 py-3">Entidad</th>
                <th className="px-4 py-3">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-biblio-border">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono text-biblio-muted">
                    {new Date(log.createdAt).toLocaleString('es-EC')}
                  </td>
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-biblio-ink">{log.actorEmail ?? 'Sistema'}</p>
                    <p className="text-[11px] text-biblio-muted">{log.actorRole ?? '-'}</p>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="rounded bg-blue-50 px-2 py-0.5 font-mono font-semibold text-biblio-primary">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-biblio-muted">{log.entityType}</td>
                  <td className="px-4 py-2.5 text-biblio-ink">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
