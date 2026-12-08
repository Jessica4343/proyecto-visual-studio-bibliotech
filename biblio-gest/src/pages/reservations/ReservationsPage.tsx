import React, { useEffect, useState } from 'react';
import { CalendarClock, Loader2, Plus, RefreshCw, XCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { catalogService } from '../../services/catalogService';
import { circulationService } from '../../services/circulationService';
import { readerService } from '../../services/readerService';
import type { Book, Reader, Reservation } from '../../types/bibliogest';
import { RESERVATION_STATUS_LABELS, formatDateTimeGuayaquil } from '../../utils/formatters';
import { Card, EmptyState, Modal, PageHeader, StatusBadge } from '../../components/ui/UiPrimitives';

export function ReservationsPage() {
  const { role } = useAuth();
  const { showToast } = useToast();
  const isStaff = role === 'admin' || role === 'librarian';

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [readers, setReaders] = useState<Reader[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedBookId, setSelectedBookId] = useState('');
  const [selectedReaderId, setSelectedReaderId] = useState('');
  const [observations, setObservations] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      if (isStaff) {
        await circulationService.syncStatuses().catch(() => {});
        const [resList, bookList, readerList] = await Promise.all([
          circulationService.listReservations(),
          catalogService.listBooks({ onlyActive: true }),
          readerService.listReaders(true),
        ]);
        setReservations(resList);
        setBooks(bookList);
        setReaders(readerList);
      } else {
        const [resList, bookList] = await Promise.all([
          circulationService.listReservations(),
          catalogService.listBooks({ onlyActive: true }),
        ]);
        setReservations(resList);
        setBooks(bookList);
      }
    } catch (err) {
      showToast('Error al cargar reservas', 'error', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [isStaff]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBookId) {
      showToast('Selecciona un libro', 'warning');
      return;
    }
    if (isStaff && !selectedReaderId) {
      showToast('Selecciona el lector solicitante', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const result = await circulationService.createReservation({
        bookId: selectedBookId,
        readerId: isStaff ? selectedReaderId : undefined,
        observations,
      });
      showToast(
        result.status === 'disponible_retiro'
          ? 'Reserva apartada y lista para retirar'
          : 'Reserva agregada a la cola de espera FIFO',
        'success'
      );
      setModalOpen(false);
      setObservations('');
      await loadData();
    } catch (err) {
      showToast('No se pudo crear la reserva', 'error', getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id: string) => {
    if (!window.confirm('¿Cancelar esta reserva? Si tiene ejemplar apartado, se asignará al siguiente lector en espera o volverá a disponible.')) return;
    try {
      await circulationService.cancelReservation(id);
      showToast('Reserva cancelada correctamente', 'info');
      await loadData();
    } catch (err) {
      showToast('Error al cancelar reserva', 'error', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isStaff ? 'Gestión de Reservas' : 'Mis Reservas'}
        description="Cola FIFO de reservas por orden de solicitud, expiración automática y asignación inmediata al existir ejemplares."
        actions={
          <div className="flex gap-2">
            {isStaff && (
              <button
                type="button"
                onClick={loadData}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-4 w-4" /> Verificar expiraciones
              </button>
            )}
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-4 py-2 text-sm font-semibold"
            >
              <Plus className="h-4 w-4" /> Nueva Reserva
            </button>
          </div>
        }
      />

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-biblio-600" /></div>
        ) : reservations.length === 0 ? (
          <EmptyState icon={<CalendarClock className="h-7 w-7" />} title="No hay reservas" description="Las reservas solicitadas aparecerán aquí con su estado en cola." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Libro</th>
                  {isStaff && <th className="px-4 py-3">Lector</th>}
                  <th className="px-4 py-3">Ejemplar Asignado</th>
                  <th className="px-4 py-3">Solicitada</th>
                  <th className="px-4 py-3">Vencimiento Retiro</th>
                  <th className="px-4 py-3 text-center">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reservations.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold text-biblio-900">{r.book?.title}</p>
                      <p className="text-slate-500">ISBN: {r.book?.isbn}</p>
                    </td>
                    {isStaff && (
                      <td className="px-4 py-3 text-xs">
                        <p className="font-medium text-slate-800">{r.reader?.first_name} {r.reader?.last_name}</p>
                        <p className="text-slate-500">{r.reader?.identification}</p>
                      </td>
                    )}
                    <td className="px-4 py-3 text-xs font-mono">
                      {r.assigned_copy ? `${r.assigned_copy.copy_code} (${r.assigned_copy.location})` : 'En espera FIFO'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDateTimeGuayaquil(r.requested_at)}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {r.expires_at ? formatDateTimeGuayaquil(r.expires_at) : '-'}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <StatusBadge
                        label={RESERVATION_STATUS_LABELS[r.status] || r.status}
                        variant={
                          r.status === 'disponible_retiro'
                            ? 'success'
                            : r.status === 'pendiente'
                            ? 'warning'
                            : r.status === 'expirada'
                            ? 'danger'
                            : 'neutral'
                        }
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {(r.status === 'pendiente' || r.status === 'disponible_retiro') && (
                        <button
                          type="button"
                          onClick={() => handleCancel(r.id)}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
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
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Solicitar Reserva de Libro">
        <form onSubmit={handleCreate} className="space-y-4">
          {isStaff && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Lector *</label>
              <select
                value={selectedReaderId}
                onChange={(e) => setSelectedReaderId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Seleccionar lector...</option>
                {readers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.first_name} {r.last_name} ({r.identification})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Libro activo *</label>
            <select
              value={selectedBookId}
              onChange={(e) => setSelectedBookId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Seleccionar libro...</option>
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title} — ({b.available_copies} disp. / {b.total_copies} total)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Observaciones</label>
            <textarea
              rows={2}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancelar</button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-4 py-2 text-xs font-semibold"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Registrar Reserva
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
