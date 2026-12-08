import React, { useEffect, useMemo, useState } from 'react';
import { FileDown, Loader2, RotateCcw, Search } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { circulationService } from '../../services/circulationService';
import { settingsAndAdminService } from '../../services/settingsAndAdminService';
import type { CopyPhysicalCondition, LibrarySettings, Loan, LoanItem, ReturnRecord } from '../../types/bibliogest';
import { generateReturnReceiptPDF } from '../../utils/exportUtils';
import {
  PHYSICAL_CONDITION_LABELS,
  calculateOverdueDays,
  formatDateDDMMAAAA,
  formatDateTimeGuayaquil,
  formatUSD,
} from '../../utils/formatters';
import { Card, EmptyState, Modal, PageHeader, StatusBadge } from '../../components/ui/UiPrimitives';

interface PendingItemRow {
  loan: Loan;
  item: LoanItem;
}

export function ReturnsPage() {
  const { profile, librarySettings } = useAuth();
  const { showToast } = useToast();

  const [loans, setLoans] = useState<Loan[]>([]);
  const [returns, setReturns] = useState<ReturnRecord[]>([]);
  const [settings, setSettings] = useState<LibrarySettings | null>(librarySettings);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal devolución
  const [selectedPending, setSelectedPending] = useState<PendingItemRow | null>(null);
  const [condition, setCondition] = useState<CopyPhysicalCondition>('bueno');
  const [damageFine, setDamageFine] = useState<string>('0');
  const [observations, setObservations] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [l, ret, cfg] = await Promise.all([
        circulationService.listLoans(),
        circulationService.listReturns(),
        settingsAndAdminService.getLibrarySettings(),
      ]);
      setLoans(l);
      setReturns(ret);
      setSettings(cfg);
    } catch (err) {
      showToast('Error al cargar devoluciones', 'error', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const pendingItems: PendingItemRow[] = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list: PendingItemRow[] = [];
    for (const loan of loans) {
      if (loan.status === 'cancelado' || loan.status === 'devuelto') continue;
      for (const item of loan.items || []) {
        if (item.status !== 'prestado') continue;
        const text = `${loan.loan_code} ${loan.reader?.first_name || ''} ${loan.reader?.last_name || ''} ${loan.reader?.identification || ''} ${item.copy?.copy_code || ''} ${item.book?.title || ''}`.toLowerCase();
        if (q && !text.includes(q)) continue;
        list.push({ loan, item });
      }
    }
    return list;
  }, [loans, search]);

  const openReturnModal = (row: PendingItemRow) => {
    setSelectedPending(row);
    setCondition('bueno');
    setDamageFine('0');
    setObservations('');
  };

  const estimatedDelayDays = selectedPending ? calculateOverdueDays(selectedPending.loan.due_date) : 0;
  const dailyRate = Number(settings?.daily_fine_usd || 0.5);
  const estimatedDelayFine = Number((estimatedDelayDays * dailyRate).toFixed(2));

  const handleConfirmReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPending) return;
    setSubmitting(true);
    try {
      const result = await circulationService.registerReturn({
        loanItemId: selectedPending.item.id,
        physicalCondition: condition,
        damageFineUsd: Math.max(0, Number(damageFine) || 0),
        observations,
      });

      showToast(
        `Devolución ${result.receipt_code} registrada`,
        'success',
        result.fine_amount > 0
          ? `Se generó una multa de ${formatUSD(result.fine_amount)}.`
          : `Ejemplar actualizado a estado: ${result.new_copy_status}.`
      );

      generateReturnReceiptPDF({
        libraryName: settings?.library_name || 'BiblioGest',
        receiptCode: result.receipt_code,
        loanCode: selectedPending.loan.loan_code,
        readerName: `${selectedPending.loan.reader?.first_name || ''} ${selectedPending.loan.reader?.last_name || ''}`,
        readerId: selectedPending.loan.reader?.identification || '',
        bookTitle: selectedPending.item.book?.title || '',
        copyCode: selectedPending.item.copy?.copy_code || '',
        returnDate: new Date().toISOString(),
        daysOverdue: result.days_overdue,
        fineAmount: result.fine_amount,
        condition: PHYSICAL_CONDITION_LABELS[condition] || condition,
        observations,
        librarianName: profile?.full_name || 'Bibliotecario',
      });

      setSelectedPending(null);
      await loadData();
    } catch (err) {
      showToast('No se pudo registrar la devolución', 'error', getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const downloadReceipt = (ret: ReturnRecord) => {
    generateReturnReceiptPDF({
      libraryName: settings?.library_name || 'BiblioGest',
      receiptCode: ret.receipt_code,
      loanCode: ret.loan?.loan_code || '',
      readerName: `${ret.reader?.first_name || ''} ${ret.reader?.last_name || ''}`,
      readerId: ret.reader?.identification || '',
      bookTitle: ret.copy?.book?.title || '',
      copyCode: ret.copy?.copy_code || '',
      returnDate: ret.return_date,
      daysOverdue: ret.days_overdue,
      fineAmount: Number(ret.fine_amount),
      condition: PHYSICAL_CONDITION_LABELS[ret.physical_condition_on_return] || ret.physical_condition_on_return,
      observations: ret.observations,
      librarianName: ret.librarian?.full_name || 'Personal BiblioGest',
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Módulo de Devoluciones"
        description="Registra retornos de ejemplares, calcula retrasos y multas automáticamente y asigna reservas en cola FIFO."
      />

      <Card className="p-4">
        <div className="relative max-w-lg">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar préstamo pendiente por código, lector, ejemplar o libro..."
            className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm"
          />
        </div>
      </Card>

      {/* Ejemplares pendientes de devolución */}
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b bg-slate-50 flex items-center justify-between">
          <h2 className="text-sm font-bold text-biblio-900">Ejemplares Pendientes de Devolución</h2>
          <StatusBadge label={`${pendingItems.length} pendiente(s)`} variant="info" />
        </div>

        {loading ? (
          <div className="flex justify-center py-10"><Loader2 className="h-7 w-7 animate-spin text-biblio-600" /></div>
        ) : pendingItems.length === 0 ? (
          <EmptyState icon={<RotateCcw className="h-7 w-7" />} title="Sin ejemplares pendientes" description="No existen préstamos pendientes por devolver." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Préstamo</th>
                  <th className="px-4 py-3">Lector</th>
                  <th className="px-4 py-3">Libro / Ejemplar</th>
                  <th className="px-4 py-3">Fecha Límite</th>
                  <th className="px-4 py-3 text-center">Retraso</th>
                  <th className="px-4 py-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pendingItems.map(({ loan, item }) => {
                  const overdueDays = calculateOverdueDays(loan.due_date);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-semibold text-biblio-900">{loan.loan_code}</td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-semibold text-slate-800">{loan.reader?.first_name} {loan.reader?.last_name}</p>
                        <p className="text-slate-500">ID: {loan.reader?.identification}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-semibold text-biblio-900">{item.book?.title}</p>
                        <p className="font-mono text-slate-500">Ejemplar: {item.copy?.copy_code}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">{formatDateDDMMAAAA(loan.due_date)}</td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge
                          label={overdueDays > 0 ? `${overdueDays} día(s)` : 'A tiempo'}
                          variant={overdueDays > 0 ? 'danger' : 'success'}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openReturnModal({ loan, item })}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-3 py-1.5 text-xs font-semibold"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Registrar Devolución
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Historial de devoluciones */}
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b bg-slate-50">
          <h2 className="text-sm font-bold text-biblio-900">Historial de Devoluciones</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Comprobante</th>
                <th className="px-4 py-3">Lector</th>
                <th className="px-4 py-3">Libro / Ejemplar</th>
                <th className="px-4 py-3">Fecha Devolución</th>
                <th className="px-4 py-3 text-center">Retraso</th>
                <th className="px-4 py-3 text-right">Multa</th>
                <th className="px-4 py-3 text-right">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {returns.map((ret) => (
                <tr key={ret.id} className="hover:bg-slate-50 text-xs">
                  <td className="px-4 py-3 font-mono font-semibold text-biblio-900">{ret.receipt_code}</td>
                  <td className="px-4 py-3">{ret.reader?.first_name} {ret.reader?.last_name}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{ret.copy?.book?.title}</p>
                    <p className="font-mono text-slate-500">{ret.copy?.copy_code}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatDateTimeGuayaquil(ret.return_date)}</td>
                  <td className="px-4 py-3 text-center">{ret.days_overdue} d.</td>
                  <td className="px-4 py-3 text-right font-semibold text-biblio-900">{formatUSD(ret.fine_amount)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => downloadReceipt(ret)}
                      className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold text-biblio-700 hover:bg-sky-50"
                    >
                      <FileDown className="h-3.5 w-3.5" /> Comprobante
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal Registrar Devolución */}
      <Modal
        open={Boolean(selectedPending)}
        onClose={() => setSelectedPending(null)}
        title="Confirmar Devolución de Ejemplar"
        subtitle={
          selectedPending
            ? `Préstamo ${selectedPending.loan.loan_code} • Ejemplar ${selectedPending.item.copy?.copy_code}`
            : undefined
        }
      >
        {selectedPending && (
          <form onSubmit={handleConfirmReturn} className="space-y-4 text-sm">
            <div className="rounded-xl bg-slate-50 border p-4 text-xs space-y-1.5">
              <p><strong>Libro:</strong> {selectedPending.item.book?.title}</p>
              <p><strong>Lector:</strong> {selectedPending.loan.reader?.first_name} {selectedPending.loan.reader?.last_name}</p>
              <p><strong>Fecha límite:</strong> {formatDateDDMMAAAA(selectedPending.loan.due_date)}</p>
              <p>
                <strong>Retraso calculado:</strong>{' '}
                <span className={estimatedDelayDays > 0 ? 'text-rose-600 font-bold' : 'text-emerald-700 font-semibold'}>
                  {estimatedDelayDays} día(s) — Multa automática por retraso: {formatUSD(estimatedDelayFine)}
                </span>
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Estado físico al retorno *</label>
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as CopyPhysicalCondition)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="nuevo">Nuevo</option>
                  <option value="bueno">Bueno</option>
                  <option value="regular">Regular</option>
                  <option value="deteriorado">Deteriorado (pasa a reparación)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Multa adicional por daño (USD)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={damageFine}
                  onChange={(e) => setDamageFine(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Observaciones físicas</label>
              <textarea
                rows={3}
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                placeholder="Anotar estado de lomo, páginas, cubierta..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t">
              <button type="button" onClick={() => setSelectedPending(null)} className="rounded-xl border px-4 py-2 text-xs font-semibold">
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Registrar y Emitir Comprobante
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
