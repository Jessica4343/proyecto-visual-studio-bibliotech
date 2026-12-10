'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CircleDollarSign, FileDown } from 'lucide-react';
import type { Fine, Payment, PaymentMethod } from '@/types/models';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LoadingState, EmptyState, ErrorBanner } from '@/components/ui/FeedbackStates';
import { useToast } from '@/components/ui/ToastProvider';
import { downloadPaymentReceiptPDF } from '@/lib/export/exporters';
import { filterDecimalOnly } from '@/lib/inputFilters';

export default function FinesAdminPage() {
  const { notify } = useToast();
  const [fines, setFines] = useState<Fine[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [payTarget, setPayTarget] = useState<Fine | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('EFECTIVO');
  const [referenceNote, setReferenceNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [fRes, pRes] = await Promise.all([fetch('/api/fines'), fetch('/api/payments')]);
      const [fData, pData] = await Promise.all([fRes.json(), pRes.json()]);
      if (!fRes.ok) throw new Error(fData.error || 'Error cargando multas');
      setFines(fData.items ?? []);
      setPayments(pData.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/fines/${payTarget.id}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number(amount),
          paymentMethod: method,
          referenceNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'No se pudo registrar el pago', 'error');
        return;
      }
      notify(`Pago confirmado (${data.payment.receiptNumber})`, 'success');
      setPayTarget(null);
      setReferenceNote('');
      loadData();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-biblio-ink">Multas y Pagos Administrativos</h1>
        <p className="text-sm text-biblio-muted">
          Cálculo exacto con precisión NUMERIC(10,2). Los pagos solo quedan registrados tras confirmación de un bibliotecario autorizado.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {loading ? (
        <LoadingState message="Cargando estado de multas y pagos..." />
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-biblio-navy">Multas Registradas ({fines.length})</h2>
            {fines.length === 0 ? (
              <EmptyState title="Sin multas" description="No existen multas registradas actualmente." />
            ) : (
              <div className="card overflow-x-auto">
                <table className="min-w-full divide-y divide-biblio-border text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-biblio-muted">
                    <tr>
                      <th className="px-4 py-3">Lector</th>
                      <th className="px-4 py-3">Préstamo / Motivo</th>
                      <th className="px-4 py-3">Retraso</th>
                      <th className="px-4 py-3">Monto / Pagado / Saldo</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-4 py-3 text-right">Cobro</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-biblio-border">
                    {fines.map((fine) => (
                      <tr key={fine.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-biblio-ink">{fine.readerName}</p>
                          <p className="text-xs text-biblio-muted">{fine.readerDocumentId}</p>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p className="font-mono font-semibold text-biblio-navy">{fine.loanCode}</p>
                          <p className="text-biblio-muted">{fine.reason}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-biblio-muted">
                          {fine.daysOverdue} día(s) × ${fine.dailyRate.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p className="font-semibold text-biblio-ink">Total: ${fine.amount.toFixed(2)}</p>
                          <p className="text-emerald-700">Pagado: ${fine.paidAmount.toFixed(2)}</p>
                          <p className="font-bold text-red-700">Saldo: ${fine.balance.toFixed(2)}</p>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={fine.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          {fine.status === 'PENDIENTE' || fine.status === 'PARCIAL' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setPayTarget(fine);
                                setAmount(fine.balance.toFixed(2));
                                setMethod('EFECTIVO');
                              }}
                              className="btn-primary px-3 py-1.5 text-xs"
                            >
                              <CircleDollarSign className="h-3.5 w-3.5" /> Registrar pago
                            </button>
                          ) : (
                            <span className="text-xs text-emerald-700 font-medium">Saldada</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-biblio-navy">Historial de Pagos y Comprobantes ({payments.length})</h2>
            {payments.length === 0 ? (
              <EmptyState title="Sin pagos registrados" description="Los comprobantes administrativos aparecerán aquí." />
            ) : (
              <div className="card overflow-x-auto">
                <table className="min-w-full divide-y divide-biblio-border text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-biblio-muted">
                    <tr>
                      <th className="px-4 py-3">Comprobante</th>
                      <th className="px-4 py-3">Lector</th>
                      <th className="px-4 py-3">Método</th>
                      <th className="px-4 py-3">Monto</th>
                      <th className="px-4 py-3">Registrado por</th>
                      <th className="px-4 py-3 text-right">PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-biblio-border">
                    {payments.map((pay) => (
                      <tr key={pay.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-biblio-navy">
                          {pay.receiptNumber}
                          <p className="font-sans text-[11px] font-normal text-biblio-muted">{pay.paidAt.slice(0, 10)}</p>
                        </td>
                        <td className="px-4 py-3 text-biblio-ink">{pay.readerName}</td>
                        <td className="px-4 py-3 text-xs text-biblio-muted">{pay.paymentMethod}</td>
                        <td className="px-4 py-3 font-semibold text-emerald-700">${pay.amount.toFixed(2)}</td>
                        <td className="px-4 py-3 text-xs text-biblio-muted">{pay.recordedByName}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => downloadPaymentReceiptPDF(pay)}
                            className="btn-secondary px-2.5 py-1.5 text-xs"
                          >
                            <FileDown className="h-3.5 w-3.5" /> Comprobante PDF
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <Modal
        open={Boolean(payTarget)}
        title="Confirmar Pago Administrativo"
        description={`Lector: ${payTarget?.readerName ?? ''} | Saldo pendiente: $${payTarget?.balance.toFixed(2) ?? '0.00'}`}
        onClose={() => setPayTarget(null)}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <label htmlFor="pay-amount" className="mb-1 block text-xs font-semibold text-biblio-ink">Monto recibido (USD) *</label>
            <input
              id="pay-amount"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(filterDecimalOnly(e.target.value))}
              placeholder="0.00"
              className="input-field"
              required
            />
          </div>
          <div>
            <label htmlFor="pay-method" className="mb-1 block text-xs font-semibold text-biblio-ink">Método de pago administrativo *</label>
            <select id="pay-method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className="input-field">
              <option value="EFECTIVO">Efectivo en ventanilla</option>
              <option value="TRANSFERENCIA">Transferencia verificada</option>
              <option value="TARJETA_POS">Tarjeta POS presencial</option>
              <option value="OTRO">Otro autorizado</option>
            </select>
          </div>
          <div>
            <label htmlFor="pay-ref" className="mb-1 block text-xs font-semibold text-biblio-ink">Referencia / Observación</label>
            <input id="pay-ref" value={referenceNote} onChange={(e) => setReferenceNote(e.target.value)} className="input-field" placeholder="Ej. Recibo físico #402" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setPayTarget(null)} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Confirmando...' : 'Confirmar pago y emitir comprobante'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
