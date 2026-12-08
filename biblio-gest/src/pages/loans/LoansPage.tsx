import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Loader2, Plus, Search, XCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { circulationService } from '../../services/circulationService';
import { inventoryService } from '../../services/inventoryService';
import { readerService } from '../../services/readerService';
import { settingsAndAdminService } from '../../services/settingsAndAdminService';
import type { BookCopy, LibrarySettings, Loan, Reader } from '../../types/bibliogest';
import {
  LOAN_STATUS_LABELS,
  addDaysISO,
  formatDateDDMMAAAA,
  getTodayEcuadorISO,
} from '../../utils/formatters';
import {
  Card,
  EmptyState,
  Modal,
  PageHeader,
  StatusBadge,
} from '../../components/ui/UiPrimitives';

export function LoansPage() {
  const { role } = useAuth();
  const { showToast } = useToast();
  const isStaff = role === 'admin' || role === 'librarian';

  const [loans, setLoans] = useState<Loan[]>([]);
  const [readers, setReaders] = useState<Reader[]>([]);
  const [copies, setCopies] = useState<BookCopy[]>([]);
  const [settings, setSettings] = useState<LibrarySettings | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modal nuevo préstamo
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedReaderId, setSelectedReaderId] = useState('');
  const [selectedCopyIds, setSelectedCopyIds] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState('');
  const [observations, setObservations] = useState('');
  const [copySearch, setCopySearch] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      if (isStaff) {
        await circulationService.syncStatuses().catch(() => {});
        const [l, r, c, s] = await Promise.all([
          circulationService.listLoans(),
          readerService.listReaders(true),
          inventoryService.listCopies(),
          settingsAndAdminService.getLibrarySettings(),
        ]);
        setLoans(l);
        setReaders(r);
        setCopies(c.filter((cp) => cp.status === 'disponible' || cp.status === 'reservado'));
        setSettings(s);
      } else {
        setLoans(await circulationService.listLoans());
      }
    } catch (err) {
      showToast('Error al cargar préstamos', 'error', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [isStaff]);

  const filteredLoans = useMemo(() => {
    const q = search.trim().toLowerCase();
    return loans.filter((l) => {
      if (statusFilter && l.status !== statusFilter) return false;
      if (!q) return true;
      const readerName = `${l.reader?.first_name || ''} ${l.reader?.last_name || ''} ${l.reader?.identification || ''}`.toLowerCase();
      return l.loan_code.toLowerCase().includes(q) || readerName.includes(q);
    });
  }, [loans, search, statusFilter]);

  const handleReaderSelect = (readerId: string) => {
    setSelectedReaderId(readerId);
    const readerObj = readers.find((r) => r.id === readerId);
    const typeCfg = settings?.reader_types?.find((t) => t.key === readerObj?.reader_type);
    const days = typeCfg?.loanDays || settings?.loan_duration_days || 7;
    setDueDate(addDaysISO(getTodayEcuadorISO(), days));
  };

  const openNewLoanModal = () => {
    setSelectedReaderId('');
    setSelectedCopyIds([]);
    setCopySearch('');
    setObservations('');
    setDueDate(addDaysISO(getTodayEcuadorISO(), settings?.loan_duration_days || 7));
    setModalOpen(true);
  };

  const toggleCopy = (copyId: string) => {
    setSelectedCopyIds((prev) =>
      prev.includes(copyId) ? prev.filter((id) => id !== copyId) : [...prev, copyId]
    );
  };

  const handleCreateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReaderId) {
      showToast('Selecciona un lector activo', 'warning');
      return;
    }
    if (selectedCopyIds.length === 0) {
      showToast('Selecciona al menos un ejemplar físico', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const res = await circulationService.createLoan({
        readerId: selectedReaderId,
        copyIds: selectedCopyIds,
        dueDate,
        observations,
      });
      showToast(`Préstamo ${res.loan_code} registrado`, 'success');
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast('No se pudo registrar el préstamo', 'error', getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelLoan = async (loan: Loan) => {
    if (!window.confirm(`¿Cancelar el préstamo ${loan.loan_code} y liberar sus ejemplares?`)) return;
    try {
      await circulationService.cancelLoanIfAllowed(loan.id, 'Cancelado administrativamente por el personal');
      showToast(`Préstamo ${loan.loan_code} cancelado`, 'info');
      await loadData();
    } catch (err) {
      showToast('Error al cancelar préstamo', 'error', getErrorMessage(err));
    }
  };

  const filteredCopies = copies.filter((c) => {
    const q = copySearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.copy_code.toLowerCase().includes(q) ||
      (c.book?.title || '').toLowerCase().includes(q) ||
      (c.book?.isbn || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={isStaff ? 'Gestión de Préstamos' : 'Mis Préstamos'}
        description={
          isStaff
            ? 'Circulación bibliotecaria transaccional con verificación de límites, disponibilidad real y registro de auditoría.'
            : 'Consulta tus préstamos activos, fechas límite de devolución e historial.'
        }
        actions={
          isStaff && (
            <button
              type="button"
              onClick={openNewLoanModal}
              className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-4 py-2.5 text-sm font-semibold"
            >
              <Plus className="h-4 w-4" /> Nuevo Préstamo
            </button>
          )
        }
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-8 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por código de préstamo, lector o cédula..."
              className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-4">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Todos los estados</option>
              <option value="activo">Activo</option>
              <option value="vencido">Vencido</option>
              <option value="devuelto">Devuelto</option>
              <option value="cancelado">Cancelado</option>
            </select>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-biblio-600" /></div>
        ) : filteredLoans.length === 0 ? (
          <EmptyState icon={<ArrowLeftRight className="h-7 w-7" />} title="Sin préstamos registrados" description="No existen préstamos que coincidan con el filtro seleccionado." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Lector</th>
                  <th className="px-4 py-3">Ejemplares</th>
                  <th className="px-4 py-3">Fecha Préstamo</th>
                  <th className="px-4 py-3">Fecha Límite</th>
                  <th className="px-4 py-3 text-center">Estado</th>
                  {isStaff && <th className="px-4 py-3 text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLoans.map((loan) => (
                  <tr key={loan.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-semibold text-biblio-900">{loan.loan_code}</td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold text-slate-800">{loan.reader?.first_name} {loan.reader?.last_name}</p>
                      <p className="text-slate-500">ID: {loan.reader?.identification}</p>
                    </td>
                    <td className="px-4 py-3 text-xs space-y-1">
                      {(loan.items || []).map((item) => (
                        <div key={item.id} className="flex items-center gap-1.5">
                          <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-[11px]">
                            {item.copy?.copy_code}
                          </span>
                          <span className="truncate max-w-[220px]">{item.book?.title}</span>
                        </div>
                      ))}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDateDDMMAAAA(loan.loan_date)}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-biblio-900">{formatDateDDMMAAAA(loan.due_date)}</td>
                    <td className="px-4 py-3 text-center">
                      <StatusBadge
                        label={LOAN_STATUS_LABELS[loan.status] || loan.status}
                        variant={
                          loan.status === 'vencido'
                            ? 'danger'
                            : loan.status === 'devuelto'
                            ? 'success'
                            : loan.status === 'cancelado'
                            ? 'neutral'
                            : 'info'
                        }
                      />
                    </td>
                    {isStaff && (
                      <td className="px-4 py-3 text-right">
                        {loan.status === 'activo' && (
                          <button
                            type="button"
                            onClick={() => handleCancelLoan(loan)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                            title="Cancelar préstamo"
                          >
                            <XCircle className="h-4 w-4" /> Cancelar
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Modal Nuevo Préstamo */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar Nuevo Préstamo"
        subtitle="La operación valida estado del lector, límite máximo de ejemplares y bloquea copias en transacción PostgreSQL."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleCreateLoan} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Lector activo *</label>
              <select
                value={selectedReaderId}
                onChange={(e) => handleReaderSelect(e.target.value)}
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
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha límite de devolución *</label>
              <input
                type="date"
                value={dueDate}
                min={getTodayEcuadorISO()}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700">
                Ejemplares físicos disponibles ({selectedCopyIds.length} seleccionado/s)
              </label>
              <input
                type="text"
                value={copySearch}
                onChange={(e) => setCopySearch(e.target.value)}
                placeholder="Filtrar por código o libro..."
                className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs w-56"
              />
            </div>
            <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-300 divide-y bg-slate-50">
              {filteredCopies.length === 0 ? (
                <p className="p-4 text-xs text-slate-500 text-center">No hay ejemplares disponibles.</p>
              ) : (
                filteredCopies.map((copy) => {
                  const checked = selectedCopyIds.includes(copy.id);
                  return (
                    <label key={copy.id} className="flex items-center justify-between gap-3 p-2.5 text-xs cursor-pointer hover:bg-white">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCopy(copy.id)}
                          className="rounded border-slate-300 text-biblio-600"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-biblio-900 truncate">{copy.book?.title}</p>
                          <p className="text-slate-500">
                            Código: <strong className="font-mono">{copy.copy_code}</strong> • {copy.location}
                          </p>
                        </div>
                      </div>
                      <StatusBadge
                        label={copy.status === 'reservado' ? 'Reservado' : 'Disponible'}
                        variant={copy.status === 'reservado' ? 'warning' : 'success'}
                      />
                    </label>
                  );
                })
              )}
            </div>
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
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border px-4 py-2 text-xs font-semibold">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirmar Préstamo
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
