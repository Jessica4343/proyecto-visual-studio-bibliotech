'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, RotateCcw, RefreshCw, Search } from 'lucide-react';
import type { Copy, Loan, Reader } from '@/types/models';
import { createLoanSchema } from '@/validators/schemas';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LoadingState, EmptyState, ErrorBanner } from '@/components/ui/FeedbackStates';
import { useToast } from '@/components/ui/ToastProvider';
import { z } from 'zod';

type CreateLoanValues = z.input<typeof createLoanSchema>;

export default function LoansAdminPage() {
  const { notify } = useToast();
  const [loans, setLoans] = useState<Loan[]>([]);
  const [readers, setReaders] = useState<Reader[]>([]);
  const [availableCopies, setAvailableCopies] = useState<Copy[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [returnTarget, setReturnTarget] = useState<Loan | null>(null);
  const [returnCondition, setReturnCondition] = useState('Bueno');
  const [returnNotes, setReturnNotes] = useState('');
  const [renewTarget, setRenewTarget] = useState<Loan | null>(null);
  const [renewReason, setRenewReason] = useState('Solicitud de renovación');
  const [actionLoading, setActionLoading] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateLoanValues>({
    resolver: zodResolver(createLoanSchema),
    defaultValues: { conditionOnLoan: 'Bueno', notes: '' },
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());

      const [lRes, rRes, cRes] = await Promise.all([
        fetch(`/api/loans?${qs.toString()}`),
        fetch('/api/readers'),
        fetch('/api/copies'),
      ]);
      const [lData, rData, cData] = await Promise.all([lRes.json(), rRes.json(), cRes.json()]);
      if (!lRes.ok) throw new Error(lData.error || 'Error cargando préstamos');
      setLoans(lData.items ?? []);
      setReaders(rData.items ?? []);
      setAvailableCopies(
        (cData.items ?? []).filter((c: Copy) => c.status === 'DISPONIBLE' || c.status === 'RESERVADO')
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function openNewLoan() {
    const firstActiveReader = readers.find((r) => r.status === 'ACTIVO');
    const firstAvailableCopy = availableCopies.find((c) => c.status === 'DISPONIBLE');
    reset({
      readerId: firstActiveReader?.id ?? '',
      copyId: firstAvailableCopy?.id ?? '',
      conditionOnLoan: 'Bueno',
      notes: '',
    });
    setCreateOpen(true);
  }

  async function onCreateLoan(values: CreateLoanValues) {
    const res = await fetch('/api/loans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'No se pudo registrar el préstamo', 'error');
      return;
    }
    notify(`Préstamo ${data.loanCode} registrado`, 'success', `Vence el ${data.dueDate.slice(0, 10)}`);
    setCreateOpen(false);
    loadAll();
  }

  async function handleConfirmReturn(e: React.FormEvent) {
    e.preventDefault();
    if (!returnTarget) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/loans/${returnTarget.id}/return`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conditionOnReturn: returnCondition, notes: returnNotes }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'No se pudo registrar la devolución', 'error');
        return;
      }
      const desc = data.fine
        ? `Retraso de ${data.daysOverdue} día(s). Multa generada: $${data.fine.amount.toFixed(2)}.`
        : 'Devolución registrada a tiempo sin multas.';
      notify(`Devolución completada (${returnTarget.loanCode})`, 'success', desc);
      setReturnTarget(null);
      setReturnNotes('');
      loadAll();
    } finally {
      setActionLoading(false);
    }
  }

  async function handleConfirmRenew(e: React.FormEvent) {
    e.preventDefault();
    if (!renewTarget) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/loans/${renewTarget.id}/renew`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: renewReason }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Renovación no permitida', 'error');
        return;
      }
      notify(`Préstamo renovado`, 'success', `Nueva fecha de vencimiento: ${data.dueDate.slice(0, 10)}`);
      setRenewTarget(null);
      loadAll();
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-biblio-ink">Préstamos, Devoluciones y Renovaciones</h1>
          <p className="text-sm text-biblio-muted">
            Ciclo transaccional de circulación con validación de disponibilidad, límites, multas automáticas y cola de reservas.
          </p>
        </div>
        <button type="button" onClick={openNewLoan} className="btn-primary">
          <Plus className="h-4 w-4" /> Registrar préstamo
        </button>
      </div>

      <div className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por código de préstamo, lector, libro o ejemplar..."
            className="input-field pl-9"
          />
        </div>
        <select aria-label="Filtrar préstamos" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field">
          <option value="">Todos los estados</option>
          <option value="ACTIVO">Activos</option>
          <option value="ATRASADO">Atrasados</option>
          <option value="DEVUELTO">Devueltos</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadAll} />}
      {loading ? (
        <LoadingState message="Cargando movimientos de circulación..." />
      ) : loans.length === 0 ? (
        <EmptyState title="Sin préstamos registrados" description="Registra un nuevo préstamo seleccionando lector y ejemplar disponible." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-biblio-border text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-biblio-muted">
              <tr>
                <th className="px-4 py-3">Código</th>
                <th className="px-4 py-3">Lector</th>
                <th className="px-4 py-3">Libro / Ejemplar</th>
                <th className="px-4 py-3">Préstamo / Vencimiento</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-biblio-border">
              {loans.map((loan) => (
                <tr key={loan.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-biblio-navy">{loan.loanCode}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-biblio-ink">{loan.readerName}</p>
                    <p className="text-xs text-biblio-muted">{loan.readerDocumentId}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-biblio-ink">{loan.bookTitle}</p>
                    <p className="font-mono text-xs text-biblio-muted">{loan.copyCode}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-biblio-muted">
                    <p>Inicio: {loan.loanDate.slice(0, 10)}</p>
                    <p className={loan.status === 'ATRASADO' ? 'font-semibold text-red-600' : ''}>
                      Vence: {loan.dueDate.slice(0, 10)} (Renov: {loan.renewalCount})
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={loan.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {loan.status !== 'DEVUELTO' ? (
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => setRenewTarget(loan)}
                          className="btn-secondary px-2.5 py-1 text-xs"
                        >
                          <RefreshCw className="h-3.5 w-3.5" /> Renovar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReturnTarget(loan);
                            setReturnCondition('Bueno');
                          }}
                          className="btn-primary px-2.5 py-1 text-xs"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Devolver
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-biblio-muted">
                        Devuelto {loan.returnedAt?.slice(0, 10)}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Nuevo Préstamo */}
      <Modal
        open={createOpen}
        title="Registrar Nuevo Préstamo"
        description="El sistema verifica automáticamente el estado del lector, disponibilidad del ejemplar y límite de préstamos."
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleSubmit(onCreateLoan)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="loan-reader" className="mb-1 block text-xs font-semibold text-biblio-ink">Lector *</label>
            <select id="loan-reader" {...register('readerId')} className="input-field">
              <option value="">Seleccione lector</option>
              {readers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.fullName} ({r.documentId}) — {r.status}
                </option>
              ))}
            </select>
            {errors.readerId && <p className="mt-1 text-xs text-red-600">{errors.readerId.message}</p>}
          </div>

          <div>
            <label htmlFor="loan-copy" className="mb-1 block text-xs font-semibold text-biblio-ink">Ejemplar disponible *</label>
            <select id="loan-copy" {...register('copyId')} className="input-field">
              <option value="">Seleccione ejemplar</option>
              {availableCopies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.bookTitle} ({c.status})
                </option>
              ))}
            </select>
            {errors.copyId && <p className="mt-1 text-xs text-red-600">{errors.copyId.message}</p>}
          </div>

          <div>
            <label htmlFor="loan-cond" className="mb-1 block text-xs font-semibold text-biblio-ink">Condición física de entrega</label>
            <select id="loan-cond" {...register('conditionOnLoan')} className="input-field">
              <option value="Excelente">Excelente</option>
              <option value="Bueno">Bueno</option>
              <option value="Desgaste leve">Desgaste leve</option>
            </select>
          </div>

          <div>
            <label htmlFor="loan-notes" className="mb-1 block text-xs font-semibold text-biblio-ink">Observaciones</label>
            <textarea id="loan-notes" rows={2} {...register('notes')} className="input-field" />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? 'Registrando...' : 'Confirmar préstamo'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Devolución */}
      <Modal
        open={Boolean(returnTarget)}
        title={`Registrar Devolución (${returnTarget?.loanCode ?? ''})`}
        description={`${returnTarget?.bookTitle ?? ''} — Ejemplar ${returnTarget?.copyCode ?? ''}`}
        onClose={() => setReturnTarget(null)}
      >
        <form onSubmit={handleConfirmReturn} className="space-y-4">
          <div>
            <label htmlFor="ret-cond" className="mb-1 block text-xs font-semibold text-biblio-ink">Condición física al recibir</label>
            <select id="ret-cond" value={returnCondition} onChange={(e) => setReturnCondition(e.target.value)} className="input-field">
              <option value="Excelente">Excelente</option>
              <option value="Bueno">Bueno</option>
              <option value="Desgaste leve">Desgaste leve</option>
              <option value="Dañado">Dañado</option>
            </select>
          </div>
          <div>
            <label htmlFor="ret-notes" className="mb-1 block text-xs font-semibold text-biblio-ink">Notas de devolución</label>
            <textarea id="ret-notes" rows={2} value={returnNotes} onChange={(e) => setReturnNotes(e.target.value)} className="input-field" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setReturnTarget(null)} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={actionLoading} className="btn-primary">
              {actionLoading ? 'Procesando...' : 'Confirmar devolución'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Renovación */}
      <Modal
        open={Boolean(renewTarget)}
        title={`Renovar Préstamo (${renewTarget?.loanCode ?? ''})`}
        description="Se comprobará el límite de renovaciones y que no existan reservas en espera incompatibles."
        onClose={() => setRenewTarget(null)}
      >
        <form onSubmit={handleConfirmRenew} className="space-y-4">
          <div>
            <label htmlFor="ren-reason" className="mb-1 block text-xs font-semibold text-biblio-ink">Motivo de renovación</label>
            <input id="ren-reason" value={renewReason} onChange={(e) => setRenewReason(e.target.value)} className="input-field" required />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setRenewTarget(null)} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={actionLoading} className="btn-primary">
              {actionLoading ? 'Renovando...' : 'Confirmar renovación'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
