import React, { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Ban, CheckCircle2, DollarSign, FileDown, Loader2, Plus } from 'lucide-react';
import { z } from 'zod';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { fineManualSchema, finePaymentSchema } from '../../schemas/bibliogestSchemas';
import { fineService } from '../../services/fineService';
import { readerService } from '../../services/readerService';
import type { Fine, FinePayment, Reader } from '../../types/bibliogest';
import { generateFinePaymentReceiptPDF } from '../../utils/exportUtils';
import {
  FINE_REASON_LABELS,
  FINE_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  formatDateDDMMAAAA,
  formatDateTimeGuayaquil,
  formatUSD,
} from '../../utils/formatters';
import { Card, EmptyState, Modal, PageHeader, StatCard, StatusBadge } from '../../components/ui/UiPrimitives';

type ManualFineForm = z.infer<typeof fineManualSchema>;
type PaymentForm = z.infer<typeof finePaymentSchema>;

export function FinesPage() {
  const { role, profile, librarySettings } = useAuth();
  const { showToast } = useToast();
  const isStaff = role === 'admin' || role === 'librarian';

  const [fines, setFines] = useState<Fine[]>([]);
  const [payments, setPayments] = useState<FinePayment[]>([]);
  const [readers, setReaders] = useState<Reader[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [payingFine, setPayingFine] = useState<Fine | null>(null);
  const [saving, setSaving] = useState(false);

  const manualForm = useForm<ManualFineForm>({
    resolver: zodResolver(fineManualSchema),
    defaultValues: { reader_id: '', loan_id: '', reason: 'dano', description: '', amount: 5, observations: '' },
  });

  const paymentForm = useForm<PaymentForm>({
    resolver: zodResolver(finePaymentSchema),
    defaultValues: { amount: 0, payment_method: 'efectivo_administrativo', notes: '' },
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [f, p, r] = await Promise.all([
        fineService.listFines(),
        fineService.listFinePayments(),
        isStaff ? readerService.listReaders() : Promise.resolve([]),
      ]);
      setFines(f);
      setPayments(p);
      setReaders(r);
    } catch (err) {
      showToast('Error al cargar multas', 'error', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [isStaff]);

  const filteredFines = useMemo(() => {
    return fines.filter((f) => (!statusFilter ? true : f.status === statusFilter));
  }, [fines, statusFilter]);

  const totalPendingUsd = fines
    .filter((f) => f.status === 'pendiente')
    .reduce((sum, f) => sum + Math.max(0, Number(f.amount) - Number(f.paid_amount)), 0);

  const totalCollectedUsd = fines.reduce((sum, f) => sum + Number(f.paid_amount), 0);

  const onCreateManualFine = async (values: ManualFineForm) => {
    setSaving(true);
    try {
      await fineService.createManualFine({
        readerId: values.reader_id,
        reason: values.reason,
        description: values.description,
        amount: values.amount,
        loanId: values.loan_id || undefined,
        observations: values.observations || undefined,
      });
      showToast('Multa registrada correctamente', 'success');
      setManualModalOpen(false);
      manualForm.reset();
      await loadData();
    } catch (err) {
      showToast('Error al registrar multa', 'error', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openPayModal = (fine: Fine) => {
    const remaining = Number((Number(fine.amount) - Number(fine.paid_amount)).toFixed(2));
    setPayingFine(fine);
    paymentForm.reset({
      amount: remaining,
      payment_method: 'efectivo_administrativo',
      notes: 'Pago administrativo registrado presencialmente en biblioteca',
    });
  };

  const onRegisterPayment = async (values: PaymentForm) => {
    if (!payingFine) return;
    setSaving(true);
    try {
      const result = await fineService.registerFinePayment({
        fineId: payingFine.id,
        amount: values.amount,
        paymentMethod: values.payment_method,
        notes: values.notes,
      });

      showToast(`Pago ${result.receipt_code} registrado`, 'success');

      generateFinePaymentReceiptPDF({
        libraryName: librarySettings?.library_name || 'BiblioGest',
        receiptCode: result.receipt_code,
        readerName: `${payingFine.reader?.first_name || ''} ${payingFine.reader?.last_name || ''}`,
        readerId: payingFine.reader?.identification || '',
        fineDescription: payingFine.description,
        amountPaid: values.amount,
        remainingBalance: result.remaining_balance,
        paymentMethod: PAYMENT_METHOD_LABELS[values.payment_method] || values.payment_method,
        paidAt: new Date().toISOString(),
        registeredBy: profile?.full_name || 'Bibliotecario',
        notes: values.notes,
      });

      setPayingFine(null);
      await loadData();
    } catch (err) {
      showToast('No se pudo registrar el pago', 'error', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAnnul = async (fine: Fine) => {
    const reason = window.prompt('Motivo de anulación administrativa de la multa:');
    if (!reason) return;
    try {
      await fineService.annulFine(fine.id, reason);
      showToast('Multa anulada correctamente', 'info');
      await loadData();
    } catch (err) {
      showToast('Error al anular multa', 'error', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isStaff ? 'Gestión de Multas y Pagos' : 'Mis Multas'}
        description={
          isStaff
            ? 'Control de multas por retrasos o daños en USD. Los pagos en caja se identifican explícitamente como registro administrativo del bibliotecario.'
            : 'Consulta tus multas pendientes, pagadas e historial de comprobantes.'
        }
        actions={
          isStaff && (
            <button
              type="button"
              onClick={() => setManualModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-4 py-2.5 text-sm font-semibold"
            >
              <Plus className="h-4 w-4" /> Registrar Multa por Daño / Otro
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Saldo Pendiente Total" value={formatUSD(totalPendingUsd)} icon={<DollarSign className="h-5 w-5" />} tone="rose" />
        <StatCard label="Total Recaudado" value={formatUSD(totalCollectedUsd)} icon={<CheckCircle2 className="h-5 w-5" />} tone="emerald" />
        <StatCard label="Multas Registradas" value={fines.length} icon={<DollarSign className="h-5 w-5" />} tone="navy" />
      </div>

      <Card className="p-4 flex items-center justify-between gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="">Todos los estados</option>
          <option value="pendiente">Pendientes</option>
          <option value="pagada">Pagadas</option>
          <option value="anulada">Anuladas</option>
        </select>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-biblio-600" /></div>
        ) : filteredFines.length === 0 ? (
          <EmptyState icon={<DollarSign className="h-7 w-7" />} title="Sin multas registradas" description="No existen multas para mostrar." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  {isStaff && <th className="px-4 py-3">Lector</th>}
                  <th className="px-4 py-3">Motivo y Descripción</th>
                  <th className="px-4 py-3 text-right">Importe</th>
                  <th className="px-4 py-3 text-right">Saldo</th>
                  <th className="px-4 py-3 text-center">Estado</th>
                  {isStaff && <th className="px-4 py-3 text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredFines.map((fine) => {
                  const balance = Math.max(0, Number(fine.amount) - Number(fine.paid_amount));
                  return (
                    <tr key={fine.id} className="hover:bg-slate-50 text-xs">
                      <td className="px-4 py-3">{formatDateDDMMAAAA(fine.fine_date)}</td>
                      {isStaff && (
                        <td className="px-4 py-3">
                          <p className="font-semibold text-biblio-900">{fine.reader?.first_name} {fine.reader?.last_name}</p>
                          <p className="text-slate-500">{fine.reader?.identification}</p>
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">{FINE_REASON_LABELS[fine.reason] || fine.reason}</p>
                        <p className="text-slate-500">{fine.description}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">{formatUSD(fine.amount)}</td>
                      <td className="px-4 py-3 text-right font-bold text-rose-700">{formatUSD(balance)}</td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge
                          label={FINE_STATUS_LABELS[fine.status] || fine.status}
                          variant={fine.status === 'pagada' ? 'success' : fine.status === 'anulada' ? 'neutral' : 'danger'}
                        />
                      </td>
                      {isStaff && (
                        <td className="px-4 py-3 text-right space-x-1">
                          {fine.status === 'pendiente' && (
                            <>
                              <button
                                type="button"
                                onClick={() => openPayModal(fine)}
                                className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 text-xs font-semibold"
                              >
                                Registrar Pago
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAnnul(fine)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                                title="Anular multa"
                              >
                                <Ban className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Historial de Pagos */}
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b bg-slate-50">
          <h2 className="text-sm font-bold text-biblio-900">Historial de Pagos Administrativos y Comprobantes</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Comprobante</th>
                <th className="px-4 py-3">Fecha y Hora</th>
                <th className="px-4 py-3">Modalidad</th>
                <th className="px-4 py-3 text-right">Importe</th>
                <th className="px-4 py-3">Registrado por</th>
                <th className="px-4 py-3 text-right">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((p) => {
                const relatedFine = fines.find((f) => f.id === p.fine_id);
                return (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-mono font-semibold text-biblio-900">{p.receipt_code}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDateTimeGuayaquil(p.paid_at)}</td>
                    <td className="px-4 py-3">{PAYMENT_METHOD_LABELS[p.payment_method] || p.payment_method}</td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-700">{formatUSD(p.amount)}</td>
                    <td className="px-4 py-3">{p.registrar?.full_name || 'Personal BiblioGest'}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          generateFinePaymentReceiptPDF({
                            libraryName: librarySettings?.library_name || 'BiblioGest',
                            receiptCode: p.receipt_code,
                            readerName: `${relatedFine?.reader?.first_name || ''} ${relatedFine?.reader?.last_name || ''}`,
                            readerId: relatedFine?.reader?.identification || '',
                            fineDescription: relatedFine?.description || 'Multa bibliotecaria',
                            amountPaid: Number(p.amount),
                            remainingBalance: relatedFine
                              ? Math.max(0, Number(relatedFine.amount) - Number(relatedFine.paid_amount))
                              : 0,
                            paymentMethod: PAYMENT_METHOD_LABELS[p.payment_method] || p.payment_method,
                            paidAt: p.paid_at,
                            registeredBy: p.registrar?.full_name || 'Personal BiblioGest',
                            notes: p.notes,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-semibold text-biblio-700 hover:bg-sky-50"
                      >
                        <FileDown className="h-3.5 w-3.5" /> Recibo
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal Multa Manual */}
      <Modal open={manualModalOpen} onClose={() => setManualModalOpen(false)} title="Registrar Multa por Daño o Extravío">
        <form onSubmit={manualForm.handleSubmit(onCreateManualFine)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Lector *</label>
            <select {...manualForm.register('reader_id')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
              <option value="">Seleccionar lector...</option>
              {readers.map((r) => (
                <option key={r.id} value={r.id}>{r.first_name} {r.last_name} ({r.identification})</option>
              ))}
            </select>
            {manualForm.formState.errors.reader_id && <p className="text-xs text-rose-600 mt-1">{manualForm.formState.errors.reader_id.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Motivo *</label>
              <select {...manualForm.register('reason')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
                <option value="dano">Daño físico</option>
                <option value="extravio">Extravío</option>
                <option value="retraso">Retraso</option>
                <option value="otro">Otro</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Importe (USD) *</label>
              <input type="number" step="0.01" {...manualForm.register('amount')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              {manualForm.formState.errors.amount && <p className="text-xs text-rose-600 mt-1">{manualForm.formState.errors.amount.message}</p>}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Descripción *</label>
            <textarea rows={2} {...manualForm.register('description')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            {manualForm.formState.errors.description && <p className="text-xs text-rose-600 mt-1">{manualForm.formState.errors.description.message}</p>}
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t">
            <button type="button" onClick={() => setManualModalOpen(false)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancelar</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 text-white px-4 py-2 text-xs font-semibold">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Registrar Multa
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Pago Administrativo */}
      <Modal
        open={Boolean(payingFine)}
        onClose={() => setPayingFine(null)}
        title="Registrar Pago Administrativo de Multa"
        subtitle="Pago presencial confirmado en biblioteca y registrado por personal autorizado."
      >
        {payingFine && (
          <form onSubmit={paymentForm.handleSubmit(onRegisterPayment)} className="space-y-4">
            <div className="rounded-xl bg-slate-50 border p-3.5 text-xs space-y-1">
              <p><strong>Lector:</strong> {payingFine.reader?.first_name} {payingFine.reader?.last_name}</p>
              <p><strong>Concepto:</strong> {payingFine.description}</p>
              <p><strong>Saldo pendiente:</strong> {formatUSD(Number(payingFine.amount) - Number(payingFine.paid_amount))}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Importe a abonar (USD) *</label>
                <input type="number" step="0.01" {...paymentForm.register('amount')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                {paymentForm.formState.errors.amount && <p className="text-xs text-rose-600 mt-1">{paymentForm.formState.errors.amount.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Modalidad *</label>
                <select {...paymentForm.register('payment_method')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
                  <option value="efectivo_administrativo">Pago administrativo en efectivo (Caja)</option>
                  <option value="transferencia_verificada">Transferencia bancaria verificada</option>
                  <option value="otro_comprobado">Otro medio comprobado</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Notas del comprobante</label>
              <input type="text" {...paymentForm.register('notes')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t">
              <button type="button" onClick={() => setPayingFine(null)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancelar</button>
              <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Confirmar Pago y Emitir Comprobante
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
