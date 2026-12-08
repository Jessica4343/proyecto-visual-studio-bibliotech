import React, { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, BookCopy as BookCopyIcon, Edit3, Loader2, Plus, Search } from 'lucide-react';
import { z } from 'zod';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { bookCopySchema } from '../../schemas/bibliogestSchemas';
import { catalogService } from '../../services/catalogService';
import { inventoryService } from '../../services/inventoryService';
import type { Book, BookCopy, CopyPhysicalCondition, CopyStatus, InventoryMovement } from '../../types/bibliogest';
import {
  COPY_STATUS_LABELS,
  PHYSICAL_CONDITION_LABELS,
  formatDateDDMMAAAA,
  formatDateTimeGuayaquil,
  getTodayEcuadorISO,
} from '../../utils/formatters';
import { Card, EmptyState, Modal, PageHeader, StatCard, StatusBadge } from '../../components/ui/UiPrimitives';

type CopyForm = z.infer<typeof bookCopySchema>;

export function InventoryPage() {
  const { showToast } = useToast();
  const [copies, setCopies] = useState<BookCopy[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<CopyStatus | ''>('');

  const [addOpen, setAddOpen] = useState(false);
  const [editingCopy, setEditingCopy] = useState<BookCopy | null>(null);
  const [newStatus, setNewStatus] = useState<'disponible' | 'en_reparacion' | 'extraviado' | 'dado_de_baja'>('disponible');
  const [newCondition, setNewCondition] = useState<CopyPhysicalCondition>('bueno');
  const [statusNotes, setStatusNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const form = useForm<CopyForm>({
    resolver: zodResolver(bookCopySchema),
    defaultValues: {
      book_id: '',
      copy_code: '',
      barcode: '',
      physical_condition: 'nuevo',
      location: 'Estantería General',
      acquisition_date: getTodayEcuadorISO(),
      status: 'disponible',
      notes: '',
    },
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [c, b, m] = await Promise.all([
        inventoryService.listCopies(),
        catalogService.listBooks(),
        inventoryService.listMovements(),
      ]);
      setCopies(c);
      setBooks(b);
      setMovements(m);
    } catch (err) {
      showToast('Error al cargar inventario', 'error', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredCopies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return copies.filter((c) => {
      if (statusFilter && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.copy_code.toLowerCase().includes(q) ||
        (c.barcode || '').toLowerCase().includes(q) ||
        (c.book?.title || '').toLowerCase().includes(q) ||
        (c.book?.isbn || '').toLowerCase().includes(q)
      );
    });
  }, [copies, search, statusFilter]);

  const onCreateCopy = async (values: CopyForm) => {
    setSaving(true);
    try {
      await inventoryService.createCopyAcquisition({
        book_id: values.book_id,
        copy_code: values.copy_code,
        barcode: values.barcode || undefined,
        physical_condition: values.physical_condition,
        location: values.location,
        acquisition_date: values.acquisition_date,
        notes: values.notes || undefined,
      });
      showToast('Adquisición de ejemplar registrada', 'success');
      setAddOpen(false);
      form.reset();
      await loadData();
    } catch (err) {
      showToast('Error al registrar ejemplar', 'error', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openStatusModal = (copy: BookCopy) => {
    setEditingCopy(copy);
    setNewStatus(
      copy.status === 'en_reparacion' || copy.status === 'extraviado' || copy.status === 'dado_de_baja'
        ? copy.status
        : 'disponible'
    );
    setNewCondition(copy.physical_condition);
    setStatusNotes('');
  };

  const onUpdateCopyStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCopy) return;
    setSaving(true);
    try {
      await inventoryService.updateCopyStatus({
        copyId: editingCopy.id,
        newStatus,
        physicalCondition: newCondition,
        notes: statusNotes,
      });
      showToast('Estado de ejemplar actualizado y registrado en kárdex', 'success');
      setEditingCopy(null);
      await loadData();
    } catch (err) {
      showToast('No se pudo actualizar el ejemplar', 'error', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const statusBadgeVariant = (status: CopyStatus) => {
    if (status === 'disponible') return 'success';
    if (status === 'prestado' || status === 'reservado') return 'info';
    if (status === 'en_reparacion') return 'warning';
    if (status === 'extraviado') return 'danger';
    return 'neutral';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventario de Ejemplares Físicos"
        description="Control unitario por código de ejemplar, adquisiciones, estados operativos, extravíos y kárdex de movimientos."
        actions={
          <button
            type="button"
            onClick={() => {
              form.reset({
                book_id: books[0]?.id || '',
                copy_code: `EJ-${Date.now().toString().slice(-5)}`,
                barcode: '',
                physical_condition: 'nuevo',
                location: 'Estantería General',
                acquisition_date: getTodayEcuadorISO(),
                status: 'disponible',
                notes: '',
              });
              setAddOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-4 py-2.5 text-sm font-semibold"
          >
            <Plus className="h-4 w-4" /> Registrar Adquisición
          </button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Ejemplares" value={copies.length} icon={<BookCopyIcon className="h-5 w-5" />} tone="navy" />
        <StatCard label="Disponibles" value={copies.filter((c) => c.status === 'disponible').length} icon={<BookCopyIcon className="h-5 w-5" />} tone="emerald" />
        <StatCard label="En Reparación" value={copies.filter((c) => c.status === 'en_reparacion').length} icon={<AlertTriangle className="h-5 w-5" />} tone="amber" />
        <StatCard label="Extraviados" value={copies.filter((c) => c.status === 'extraviado').length} icon={<AlertTriangle className="h-5 w-5" />} tone="rose" />
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-8 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por código de ejemplar, código de barras, título o ISBN..."
              className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-4">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as CopyStatus | '')}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Todos los estados operativos</option>
              <option value="disponible">Disponible</option>
              <option value="prestado">Prestado</option>
              <option value="reservado">Reservado</option>
              <option value="en_reparacion">En reparación</option>
              <option value="extraviado">Extraviado</option>
              <option value="dado_de_baja">Dado de baja</option>
            </select>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-biblio-600" /></div>
        ) : filteredCopies.length === 0 ? (
          <EmptyState icon={<BookCopyIcon className="h-7 w-7" />} title="Sin ejemplares" description="Registra adquisiciones para alimentar la disponibilidad real de cada libro." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Código Ejemplar</th>
                  <th className="px-4 py-3">Libro</th>
                  <th className="px-4 py-3">Ubicación</th>
                  <th className="px-4 py-3">Estado Físico</th>
                  <th className="px-4 py-3">Adquisición</th>
                  <th className="px-4 py-3 text-center">Estado Operativo</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredCopies.map((copy) => (
                  <tr key={copy.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-semibold text-biblio-900">
                      <p>{copy.copy_code}</p>
                      {copy.barcode && <p className="text-[11px] text-slate-400">{copy.barcode}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{copy.book?.title}</p>
                      <p className="text-slate-500">ISBN: {copy.book?.isbn}</p>
                    </td>
                    <td className="px-4 py-3">{copy.location}</td>
                    <td className="px-4 py-3">{PHYSICAL_CONDITION_LABELS[copy.physical_condition] || copy.physical_condition}</td>
                    <td className="px-4 py-3">{formatDateDDMMAAAA(copy.acquisition_date)}</td>
                    <td className="px-4 py-3 text-center">
                      <StatusBadge label={COPY_STATUS_LABELS[copy.status] || copy.status} variant={statusBadgeVariant(copy.status)} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openStatusModal(copy)}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold text-biblio-700 hover:bg-sky-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Actualizar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Movimientos Recientes */}
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b bg-slate-50">
          <h2 className="text-sm font-bold text-biblio-900">Kárdex de Movimientos de Inventario</h2>
        </div>
        <div className="overflow-x-auto max-h-80">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b uppercase text-slate-500 sticky top-0">
              <tr>
                <th className="px-4 py-2.5">Fecha y Hora</th>
                <th className="px-4 py-2.5">Ejemplar</th>
                <th className="px-4 py-2.5">Libro</th>
                <th className="px-4 py-2.5">Movimiento</th>
                <th className="px-4 py-2.5">Transición</th>
                <th className="px-4 py-2.5">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{formatDateTimeGuayaquil(m.created_at)}</td>
                  <td className="px-4 py-2.5 font-mono font-semibold text-biblio-900">{m.copy?.copy_code}</td>
                  <td className="px-4 py-2.5">{m.book?.title}</td>
                  <td className="px-4 py-2.5 uppercase font-semibold">{m.movement_type}</td>
                  <td className="px-4 py-2.5">{m.previous_status || '-'} → {m.new_status}</td>
                  <td className="px-4 py-2.5 text-slate-600">{m.notes || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal Adquisición */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Registrar Nueva Adquisición de Ejemplar">
        <form onSubmit={form.handleSubmit(onCreateCopy)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Libro *</label>
            <select {...form.register('book_id')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
              <option value="">Seleccionar libro...</option>
              {books.map((b) => (
                <option key={b.id} value={b.id}>{b.title} (ISBN: {b.isbn})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Código único de ejemplar *</label>
              <input type="text" {...form.register('copy_code')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              {form.formState.errors.copy_code && <p className="text-xs text-rose-600 mt-1">{form.formState.errors.copy_code.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Código de barras (opcional)</label>
              <input type="text" {...form.register('barcode')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Estado físico *</label>
              <select {...form.register('physical_condition')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
                <option value="nuevo">Nuevo</option>
                <option value="bueno">Bueno</option>
                <option value="regular">Regular</option>
                <option value="deteriorado">Deteriorado</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ubicación *</label>
              <input type="text" {...form.register('location')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha adquisición *</label>
              <input type="date" {...form.register('acquisition_date')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notas</label>
            <input type="text" {...form.register('notes')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t">
            <button type="button" onClick={() => setAddOpen(false)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancelar</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 text-white px-4 py-2 text-xs font-semibold">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Registrar Ejemplar
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Actualizar Estado */}
      <Modal
        open={Boolean(editingCopy)}
        onClose={() => setEditingCopy(null)}
        title={`Actualizar Ejemplar ${editingCopy?.copy_code || ''}`}
      >
        <form onSubmit={onUpdateCopyStatus} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Estado operativo</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as any)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="disponible">Disponible</option>
                <option value="en_reparacion">En reparación</option>
                <option value="extraviado">Extraviado</option>
                <option value="dado_de_baja">Dado de baja</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Estado físico</label>
              <select
                value={newCondition}
                onChange={(e) => setNewCondition(e.target.value as CopyPhysicalCondition)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="nuevo">Nuevo</option>
                <option value="bueno">Bueno</option>
                <option value="regular">Regular</option>
                <option value="deteriorado">Deteriorado</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Motivo / Observación</label>
            <textarea rows={2} value={statusNotes} onChange={(e) => setStatusNotes(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t">
            <button type="button" onClick={() => setEditingCopy(null)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancelar</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 text-white px-4 py-2 text-xs font-semibold">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Actualizar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
