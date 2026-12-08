'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, XCircle } from 'lucide-react';
import type { Book, Reader, Reservation } from '@/types/models';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LoadingState, EmptyState, ErrorBanner } from '@/components/ui/FeedbackStates';
import { useToast } from '@/components/ui/ToastProvider';

export default function ReservationsAdminPage() {
  const { notify } = useToast();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [readers, setReaders] = useState<Reader[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [readerId, setReaderId] = useState('');
  const [bookId, setBookId] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = statusFilter ? `?status=${statusFilter}` : '';
      const [resReq, rdrReq, bkReq] = await Promise.all([
        fetch(`/api/reservations${qs}`),
        fetch('/api/readers'),
        fetch('/api/books?page=1&pageSize=100'),
      ]);
      const [resData, rdrData, bkData] = await Promise.all([resReq.json(), rdrReq.json(), bkReq.json()]);
      if (!resReq.ok) throw new Error(resData.error || 'Error cargando reservas');
      setReservations(resData.items ?? []);
      setReaders(rdrData.items ?? []);
      setBooks(bkData.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ readerId, bookId, notes }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'No se pudo crear la reserva', 'error');
        return;
      }
      notify(`Reserva ${data.reservationCode} registrada (${data.status})`, 'success');
      setModalOpen(false);
      setNotes('');
      loadData();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(id: string) {
    const res = await fetch(`/api/reservations/${id}/cancel`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Error cancelando reserva', 'error');
      return;
    }
    notify('Reserva cancelada y cola actualizada', 'success');
    loadData();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-biblio-ink">Reservas y Cola de Espera</h1>
          <p className="text-sm text-biblio-muted">
            Prioridad FIFO por libro, asignación automática al devolverse ejemplares y notificaciones al lector.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setReaderId(readers.find((r) => r.status === 'ACTIVO')?.id ?? '');
            setBookId(books[0]?.id ?? '');
            setModalOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" /> Nueva reserva
        </button>
      </div>

      <div className="card flex items-center gap-3 p-4">
        <select aria-label="Filtrar por estado" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field max-w-xs">
          <option value="">Todos los estados</option>
          <option value="PENDIENTE">Pendientes (en cola)</option>
          <option value="DISPONIBLE_RETIRO">Disponibles para retiro</option>
          <option value="COMPLETADA">Completadas</option>
          <option value="CANCELADA">Canceladas</option>
          <option value="VENCIDA">Vencidas</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}
      {loading ? (
        <LoadingState message="Cargando reservas..." />
      ) : reservations.length === 0 ? (
        <EmptyState title="No hay reservas" description="Las reservas de lectores aparecerán aquí con su orden de prioridad." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-biblio-border text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-biblio-muted">
              <tr>
                <th className="px-4 py-3">Código</th>
                <th className="px-4 py-3">Lector</th>
                <th className="px-4 py-3">Libro</th>
                <th className="px-4 py-3">Prioridad / Ejemplar</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-biblio-border">
              {reservations.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-biblio-navy">{r.reservationCode}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-biblio-ink">{r.readerName}</p>
                    <p className="text-xs text-biblio-muted">{r.readerDocumentId}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-biblio-ink">{r.bookTitle}</p>
                    <p className="text-xs text-biblio-muted">Reservada: {r.reservedAt.slice(0, 10)}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-biblio-muted">
                    {r.assignedCopyCode ? (
                      <span className="font-mono font-semibold text-biblio-primary">Ejemplar {r.assignedCopyCode}</span>
                    ) : r.queuePosition ? (
                      <span>Posición #{r.queuePosition} en cola</span>
                    ) : (
                      '-'
                    )}
                    {r.expiresAt && <p>Retiro hasta: {r.expiresAt.slice(0, 10)}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {(r.status === 'PENDIENTE' || r.status === 'DISPONIBLE_RETIRO') && (
                      <button
                        type="button"
                        onClick={() => handleCancel(r.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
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

      <Modal open={modalOpen} title="Crear Reserva" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="res-reader" className="mb-1 block text-xs font-semibold text-biblio-ink">Lector *</label>
            <select id="res-reader" value={readerId} onChange={(e) => setReaderId(e.target.value)} className="input-field" required>
              <option value="">Seleccione lector</option>
              {readers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.fullName} ({r.documentId}) — {r.status}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="res-book" className="mb-1 block text-xs font-semibold text-biblio-ink">Libro *</label>
            <select id="res-book" value={bookId} onChange={(e) => setBookId(e.target.value)} className="input-field" required>
              <option value="">Seleccione libro</option>
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title} ({b.availableCopies ?? 0} disp.)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="res-notes" className="mb-1 block text-xs font-semibold text-biblio-ink">Observaciones</label>
            <textarea id="res-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="input-field" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={submitting} className="btn-primary">Confirmar reserva</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
