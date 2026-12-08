import React, { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Edit3, Eye, Loader2, Plus, Power, Search, Users } from 'lucide-react';
import { z } from 'zod';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { readerSchema } from '../../schemas/bibliogestSchemas';
import { readerService } from '../../services/readerService';
import type { Fine, Loan, Reader, Reservation } from '../../types/bibliogest';
import { READER_TYPE_LABELS, formatDateDDMMAAAA, formatUSD } from '../../utils/formatters';
import { Card, EmptyState, Modal, PageHeader, Pagination, StatusBadge } from '../../components/ui/UiPrimitives';

type ReaderForm = z.infer<typeof readerSchema>;
const PAGE_SIZE = 10;

export function ReadersPage() {
  const { showToast } = useToast();
  const [readers, setReaders] = useState<Reader[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Reader | null>(null);
  const [saving, setSaving] = useState(false);

  const [detailReader, setDetailReader] = useState<Reader | null>(null);
  const [historyBundle, setHistoryBundle] = useState<{ loans: Loan[]; fines: Fine[]; reservations: Reservation[] } | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const form = useForm<ReaderForm>({
    resolver: zodResolver(readerSchema),
    defaultValues: {
      identification: '',
      first_name: '',
      last_name: '',
      birth_date: '',
      email: '',
      phone: '',
      address: '',
      reader_type: 'estudiante',
      is_active: true,
      notes: '',
    },
  });

  const loadData = async () => {
    setLoading(true);
    try {
      setReaders(await readerService.listReaders());
    } catch (err) {
      showToast('Error al cargar lectores', 'error', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return readers.filter((r) => {
      if (typeFilter && r.reader_type !== typeFilter) return false;
      if (!q) return true;
      return (
        `${r.first_name} ${r.last_name}`.toLowerCase().includes(q) ||
        r.identification.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q)
      );
    });
  }, [readers, search, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openModal = (reader?: Reader) => {
    setEditing(reader || null);
    form.reset({
      identification: reader?.identification || '',
      first_name: reader?.first_name || '',
      last_name: reader?.last_name || '',
      birth_date: reader?.birth_date || '',
      email: reader?.email || '',
      phone: reader?.phone || '',
      address: reader?.address || '',
      reader_type: reader?.reader_type || 'estudiante',
      is_active: reader?.is_active ?? true,
      notes: reader?.notes || '',
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: ReaderForm) => {
    setSaving(true);
    try {
      if (editing) {
        await readerService.updateReader(editing.id, values);
        showToast('Ficha de lector actualizada', 'success');
      } else {
        await readerService.createReader(values);
        showToast('Lector registrado exitosamente', 'success');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast('No se pudo guardar el lector', 'error', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (reader: Reader) => {
    try {
      await readerService.toggleReaderActive(reader.id, !reader.is_active);
      showToast(reader.is_active ? 'Lector desactivado' : 'Lector activado', 'info');
      await loadData();
    } catch (err) {
      showToast('Error al cambiar estado', 'error', getErrorMessage(err));
    }
  };

  const openHistory = async (reader: Reader) => {
    setDetailReader(reader);
    setLoadingHistory(true);
    try {
      setHistoryBundle(await readerService.getReaderHistoryBundle(reader.id));
    } catch (err) {
      showToast('Error al consultar historial del lector', 'error', getErrorMessage(err));
    } finally {
      setLoadingHistory(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestión de Lectores"
        description="Padrón de usuarios lectores con validación de cédula ecuatoriana, historial de préstamos, multas y reservas."
        actions={
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-4 py-2.5 text-sm font-semibold"
          >
            <Plus className="h-4 w-4" /> Registrar Lector
          </button>
        }
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-8 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar por nombre, apellido, cédula o correo..."
              className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-4">
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Todos los tipos de lector</option>
              <option value="estudiante">Estudiante</option>
              <option value="docente">Docente</option>
              <option value="administrativo">Administrativo</option>
              <option value="publico_general">Público general</option>
            </select>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-biblio-600" /></div>
        ) : paginated.length === 0 ? (
          <EmptyState icon={<Users className="h-7 w-7" />} title="No hay lectores registrados" description="Registra un lector para iniciar préstamos o reservas." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Lector</th>
                  <th className="px-4 py-3">Cédula / ID</th>
                  <th className="px-4 py-3">Contacto</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Registro</th>
                  <th className="px-4 py-3 text-center">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginated.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-biblio-900">
                      {r.first_name} {r.last_name}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-700">{r.identification}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p>{r.email}</p>
                      <p className="text-slate-400">{r.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <StatusBadge label={READER_TYPE_LABELS[r.reader_type] || r.reader_type} variant="info" />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDateDDMMAAAA(r.registered_at)}</td>
                    <td className="px-4 py-3 text-center">
                      <StatusBadge label={r.is_active ? 'Activo' : 'Inactivo'} variant={r.is_active ? 'success' : 'neutral'} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      <button type="button" onClick={() => openHistory(r)} className="rounded-lg p-1.5 text-slate-600 hover:bg-sky-50 hover:text-biblio-700" title="Ver historial, multas y reservas">
                        <Eye className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => openModal(r)} className="rounded-lg p-1.5 text-slate-600 hover:bg-sky-50 hover:text-biblio-700" title="Editar">
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => toggleActive(r)} className="rounded-lg p-1.5 text-slate-600 hover:bg-amber-50 hover:text-amber-700" title="Activar/Desactivar">
                        <Power className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      </Card>

      {/* Modal Crear / Editar Lector */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Lector' : 'Registrar Lector'}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cédula / Pasaporte *</label>
              <input type="text" {...form.register('identification')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              {form.formState.errors.identification && <p className="text-xs text-rose-600 mt-1">{form.formState.errors.identification.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo de lector *</label>
              <select {...form.register('reader_type')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
                <option value="estudiante">Estudiante</option>
                <option value="docente">Docente</option>
                <option value="administrativo">Administrativo</option>
                <option value="publico_general">Público general</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nombres *</label>
              <input type="text" {...form.register('first_name')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              {form.formState.errors.first_name && <p className="text-xs text-rose-600 mt-1">{form.formState.errors.first_name.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Apellidos *</label>
              <input type="text" {...form.register('last_name')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              {form.formState.errors.last_name && <p className="text-xs text-rose-600 mt-1">{form.formState.errors.last_name.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha nacimiento</label>
              <input type="date" {...form.register('birth_date')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Correo electrónico *</label>
              <input type="email" {...form.register('email')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              {form.formState.errors.email && <p className="text-xs text-rose-600 mt-1">{form.formState.errors.email.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Teléfono *</label>
              <input type="text" {...form.register('phone')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              {form.formState.errors.phone && <p className="text-xs text-rose-600 mt-1">{form.formState.errors.phone.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Dirección *</label>
            <input type="text" {...form.register('address')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            {form.formState.errors.address && <p className="text-xs text-rose-600 mt-1">{form.formState.errors.address.message}</p>}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancelar</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 text-white px-4 py-2 text-xs font-semibold">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Guardar
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Historial Completo del Lector */}
      <Modal
        open={Boolean(detailReader)}
        onClose={() => setDetailReader(null)}
        title={detailReader ? `${detailReader.first_name} ${detailReader.last_name}` : ''}
        subtitle={detailReader ? `ID: ${detailReader.identification} • ${READER_TYPE_LABELS[detailReader.reader_type]}` : ''}
        maxWidth="max-w-3xl"
      >
        {loadingHistory ? (
          <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-biblio-600" /></div>
        ) : historyBundle && (
          <div className="space-y-5 text-xs">
            <div>
              <h3 className="font-bold text-biblio-900 uppercase mb-2">Préstamos ({historyBundle.loans.length})</h3>
              {historyBundle.loans.length === 0 ? <p className="text-slate-500">Sin préstamos registrados.</p> : (
                <div className="border rounded-xl divide-y max-h-44 overflow-y-auto">
                  {historyBundle.loans.map((l) => (
                    <div key={l.id} className="p-2.5 flex justify-between items-center">
                      <div>
                        <p className="font-semibold text-biblio-900">{l.loan_code}</p>
                        <p className="text-slate-500">Préstamo: {formatDateDDMMAAAA(l.loan_date)} • Límite: {formatDateDDMMAAAA(l.due_date)}</p>
                      </div>
                      <StatusBadge label={l.status} variant={l.status === 'vencido' ? 'danger' : l.status === 'devuelto' ? 'success' : 'info'} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="font-bold text-biblio-900 uppercase mb-2">Multas ({historyBundle.fines.length})</h3>
              {historyBundle.fines.length === 0 ? <p className="text-slate-500">Sin multas registradas.</p> : (
                <div className="border rounded-xl divide-y max-h-40 overflow-y-auto">
                  {historyBundle.fines.map((f) => (
                    <div key={f.id} className="p-2.5 flex justify-between items-center">
                      <div>
                        <p className="font-semibold text-slate-800">{f.description}</p>
                        <p className="text-slate-500">Total: {formatUSD(f.amount)} • Pagado: {formatUSD(f.paid_amount)}</p>
                      </div>
                      <StatusBadge label={f.status} variant={f.status === 'pagada' ? 'success' : f.status === 'anulada' ? 'neutral' : 'danger'} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="font-bold text-biblio-900 uppercase mb-2">Reservas ({historyBundle.reservations.length})</h3>
              {historyBundle.reservations.length === 0 ? <p className="text-slate-500">Sin reservas registradas.</p> : (
                <div className="border rounded-xl divide-y max-h-40 overflow-y-auto">
                  {historyBundle.reservations.map((res) => (
                    <div key={res.id} className="p-2.5 flex justify-between items-center">
                      <div>
                        <p className="font-semibold text-biblio-900">{res.book?.title}</p>
                        <p className="text-slate-500">Solicitada: {formatDateDDMMAAAA(res.requested_at)}</p>
                      </div>
                      <StatusBadge label={res.status} variant="info" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
