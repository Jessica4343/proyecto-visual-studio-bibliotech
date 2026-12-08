'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Bell, BookMarked, BookmarkCheck, CircleDollarSign, Check, XCircle } from 'lucide-react';
import type { Fine, Loan, Notification, Payment, Reader, Reservation } from '@/types/models';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LoadingState, EmptyState, ErrorBanner } from '@/components/ui/FeedbackStates';
import { useToast } from '@/components/ui/ToastProvider';

interface MyAccountData {
  reader: Reader | null;
  loans: Loan[];
  reservations: Reservation[];
  fines: Fine[];
  payments: Payment[];
  notifications: Notification[];
}

export default function ReaderAccountPage() {
  const { notify } = useToast();
  const [data, setData] = useState<MyAccountData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAccount = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/readers/me');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'No se pudo cargar tu perfil');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  async function cancelReservation(id: string) {
    const res = await fetch(`/api/reservations/${id}/cancel`, { method: 'POST' });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || 'No se pudo cancelar', 'error');
      return;
    }
    notify('Reserva cancelada', 'success');
    loadAccount();
  }

  async function markRead(id: string) {
    await fetch(`/api/notifications/${id}/read`, { method: 'POST' });
    loadAccount();
  }

  if (loading) return <LoadingState message="Cargando tu perfil de lector..." />;
  if (error || !data) return <ErrorBanner message={error ?? 'Error'} onRetry={loadAccount} />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-biblio-ink">Mi Cuenta de Lector</h1>
        <p className="text-sm text-biblio-muted">
          Consulta tus préstamos activos, historial, reservas, saldo de multas y notificaciones personales.
        </p>
      </div>

      {data.reader ? (
        <div className="card grid grid-cols-1 gap-4 p-5 sm:grid-cols-4">
          <div>
            <p className="text-xs text-biblio-muted">Nombre completo</p>
            <p className="font-semibold text-biblio-ink">{data.reader.fullName}</p>
          </div>
          <div>
            <p className="text-xs text-biblio-muted">Documento</p>
            <p className="font-mono font-semibold text-biblio-ink">{data.reader.documentId}</p>
          </div>
          <div>
            <p className="text-xs text-biblio-muted">Correo</p>
            <p className="font-medium text-biblio-ink">{data.reader.email}</p>
          </div>
          <div>
            <p className="text-xs text-biblio-muted">Estado de cuenta</p>
            <div className="mt-1">
              <StatusBadge status={data.reader.status} />
            </div>
          </div>
        </div>
      ) : (
        <EmptyState
          title="Cuenta administrativa sin ficha de lector"
          description="Tu cuenta pertenece al personal de biblioteca. Utiliza el Panel Administrativo para gestionar lectores."
        />
      )}

      {/* Notificaciones */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-biblio-navy">
          <Bell className="h-5 w-5 text-biblio-primary" /> Notificaciones ({data.notifications.length})
        </h2>
        {data.notifications.length === 0 ? (
          <p className="card p-4 text-sm text-biblio-muted">No tienes notificaciones pendientes.</p>
        ) : (
          <div className="space-y-2">
            {data.notifications.map((n) => (
              <div
                key={n.id}
                className={`card flex flex-wrap items-center justify-between gap-3 p-4 ${
                  n.isRead ? 'opacity-75' : 'border-biblio-primary/40 bg-blue-50/40'
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-biblio-ink">{n.title}</p>
                  <p className="text-xs text-biblio-muted">{n.message}</p>
                </div>
                {!n.isRead && (
                  <button type="button" onClick={() => markRead(n.id)} className="btn-secondary px-2.5 py-1 text-xs">
                    <Check className="h-3.5 w-3.5" /> Marcar leída
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Reservas */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-biblio-navy">
          <BookmarkCheck className="h-5 w-5 text-biblio-primary" /> Mis Reservas ({data.reservations.length})
        </h2>
        {data.reservations.length === 0 ? (
          <p className="card p-4 text-sm text-biblio-muted">Aún no has realizado reservas.</p>
        ) : (
          <div className="card overflow-x-auto">
            <table className="min-w-full divide-y divide-biblio-border text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-biblio-muted">
                <tr>
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Libro</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-biblio-border">
                {data.reservations.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold">{r.reservationCode}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-biblio-ink">{r.bookTitle}</p>
                      {r.queuePosition && <p className="text-xs text-biblio-muted">Posición #{r.queuePosition} en espera</p>}
                      {r.expiresAt && <p className="text-xs text-emerald-700">Retirar hasta {r.expiresAt.slice(0, 10)}</p>}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                    <td className="px-4 py-3 text-right">
                      {(r.status === 'PENDIENTE' || r.status === 'DISPONIBLE_RETIRO') && (
                        <button type="button" onClick={() => cancelReservation(r.id)} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50">
                          <XCircle className="h-3.5 w-3.5" /> Cancelar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Préstamos */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-biblio-navy">
          <BookMarked className="h-5 w-5 text-biblio-primary" /> Historial de Préstamos ({data.loans.length})
        </h2>
        {data.loans.length === 0 ? (
          <p className="card p-4 text-sm text-biblio-muted">No registras préstamos todavía.</p>
        ) : (
          <div className="card overflow-x-auto">
            <table className="min-w-full divide-y divide-biblio-border text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-biblio-muted">
                <tr>
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Libro / Ejemplar</th>
                  <th className="px-4 py-3">Fechas</th>
                  <th className="px-4 py-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-biblio-border">
                {data.loans.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold">{l.loanCode}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-biblio-ink">{l.bookTitle}</p>
                      <p className="font-mono text-xs text-biblio-muted">{l.copyCode}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-biblio-muted">
                      Préstamo: {l.loanDate.slice(0, 10)} · Vence: {l.dueDate.slice(0, 10)}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={l.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Multas */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-biblio-navy">
          <CircleDollarSign className="h-5 w-5 text-biblio-primary" /> Multas ({data.fines.length})
        </h2>
        {data.fines.length === 0 ? (
          <p className="card p-4 text-sm text-biblio-muted">No tienes multas registradas.</p>
        ) : (
          <div className="card overflow-x-auto">
            <table className="min-w-full divide-y divide-biblio-border text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-biblio-muted">
                <tr>
                  <th className="px-4 py-3">Motivo</th>
                  <th className="px-4 py-3">Monto</th>
                  <th className="px-4 py-3">Saldo pendiente</th>
                  <th className="px-4 py-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-biblio-border">
                {data.fines.map((f) => (
                  <tr key={f.id}>
                    <td className="px-4 py-3 text-xs text-biblio-ink">{f.reason}</td>
                    <td className="px-4 py-3 font-semibold">${f.amount.toFixed(2)}</td>
                    <td className="px-4 py-3 font-bold text-red-700">${f.balance.toFixed(2)}</td>
                    <td className="px-4 py-3"><StatusBadge status={f.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
