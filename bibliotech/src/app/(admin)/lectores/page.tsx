'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Search, Pencil, Ban, CheckCircle2, History } from 'lucide-react';
import type { Fine, Loan, Payment, Reader, Reservation } from '@/types/models';
import { readerSchema } from '@/validators/schemas';
import { onDigitsOnlyInput, onLettersOnlyInput } from '@/lib/inputFilters';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LoadingState, EmptyState, ErrorBanner } from '@/components/ui/FeedbackStates';
import { useToast } from '@/components/ui/ToastProvider';
import { z } from 'zod';

type ReaderFormValues = z.input<typeof readerSchema>;

interface ReaderHistoryPayload {
  reader: Reader;
  loans: Loan[];
  reservations: Reservation[];
  fines: Fine[];
  payments: Payment[];
}

export default function ReadersAdminPage() {
  const { notify } = useToast();
  const [readers, setReaders] = useState<Reader[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Reader | null>(null);
  const [historyData, setHistoryData] = useState<ReaderHistoryPayload | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReaderFormValues>({ resolver: zodResolver(readerSchema) });

  const loadReaders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);
      const res = await fetch(`/api/readers?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error cargando lectores');
      setReaders(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadReaders();
  }, [loadReaders]);

  function openCreate() {
    setEditing(null);
    reset({
      documentId: '',
      fullName: '',
      email: '',
      phone: '',
      address: '',
      status: 'ACTIVO',
      suspensionReason: '',
    });
    setModalOpen(true);
  }

  function openEdit(r: Reader) {
    setEditing(r);
    reset({
      documentId: r.documentId,
      fullName: r.fullName,
      email: r.email,
      phone: r.phone ?? '',
      address: r.address ?? '',
      status: r.status,
      suspensionReason: r.suspensionReason ?? '',
    });
    setModalOpen(true);
  }

  async function onSubmit(values: ReaderFormValues) {
    const url = editing ? `/api/readers/${editing.id}` : '/api/readers';
    const method = editing ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'No se pudo guardar el lector', 'error');
      return;
    }
    notify(editing ? 'Lector actualizado' : 'Lector registrado', 'success');
    setModalOpen(false);
    loadReaders();
  }

  async function toggleStatus(reader: Reader) {
    const nextStatus = reader.status === 'ACTIVO' ? 'SUSPENDIDO' : 'ACTIVO';
    const res = await fetch(`/api/readers/${reader.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: nextStatus,
        suspensionReason: nextStatus === 'SUSPENDIDO' ? 'Suspendido administrativamente' : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Error cambiando estado', 'error');
      return;
    }
    notify(`Lector ${nextStatus === 'ACTIVO' ? 'activado' : 'suspendido'}`, 'success');
    loadReaders();
  }

  async function openHistory(readerId: string) {
    const res = await fetch(`/api/readers/${readerId}`);
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'No se pudo cargar el historial', 'error');
      return;
    }
    setHistoryData(data);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-biblio-ink">Gestión de Lectores</h1>
          <p className="text-sm text-biblio-muted">
            Directorio protegido de lectores, validación de identidad, suspensiones e historial ({readers.length} registros).
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" /> Registrar lector
        </button>
      </div>

      <div className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, documento o correo..."
            className="input-field pl-9"
          />
        </div>
        <select aria-label="Filtrar por estado" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field">
          <option value="">Todos los estados</option>
          <option value="ACTIVO">Activos</option>
          <option value="SUSPENDIDO">Suspendidos</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadReaders} />}
      {loading ? (
        <LoadingState message="Cargando lectores..." />
      ) : readers.length === 0 ? (
        <EmptyState title="No se encontraron lectores" description="Registra un lector o ajusta los filtros." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-biblio-border text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-biblio-muted">
              <tr>
                <th className="px-4 py-3">Lector</th>
                <th className="px-4 py-3">Documento</th>
                <th className="px-4 py-3">Contacto</th>
                <th className="px-4 py-3">Actividad</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-biblio-border">
              {readers.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-biblio-ink">{r.fullName}</td>
                  <td className="px-4 py-3 font-mono text-xs text-biblio-muted">{r.documentId}</td>
                  <td className="px-4 py-3 text-xs text-biblio-muted">
                    <p>{r.email}</p>
                    <p>{r.phone ?? 'Sin teléfono'}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="mr-2 font-medium text-biblio-navy">{r.activeLoansCount ?? 0} prést.</span>
                    <span className="mr-2 text-biblio-muted">{r.pendingReservationsCount ?? 0} res.</span>
                    {(r.pendingFinesTotal ?? 0) > 0 && (
                      <span className="font-semibold text-red-600">${(r.pendingFinesTotal ?? 0).toFixed(2)} multa</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1">
                      <button
                        type="button"
                        onClick={() => openHistory(r.id)}
                        title="Ver historial completo"
                        aria-label={`Historial de ${r.fullName}`}
                        className="rounded-lg p-1.5 text-biblio-muted hover:bg-sky-50 hover:text-biblio-primary"
                      >
                        <History className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(r)}
                        aria-label={`Editar ${r.fullName}`}
                        className="rounded-lg p-1.5 text-biblio-muted hover:bg-blue-50 hover:text-biblio-primary"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleStatus(r)}
                        title={r.status === 'ACTIVO' ? 'Suspender lector' : 'Activar lector'}
                        aria-label={r.status === 'ACTIVO' ? `Suspender ${r.fullName}` : `Activar ${r.fullName}`}
                        className={`rounded-lg p-1.5 ${
                          r.status === 'ACTIVO'
                            ? 'text-red-600 hover:bg-red-50'
                            : 'text-emerald-600 hover:bg-emerald-50'
                        }`}
                      >
                        {r.status === 'ACTIVO' ? <Ban className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Crear/Editar */}
      <Modal open={modalOpen} title={editing ? 'Editar Lector' : 'Registrar Lector'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
          <div className="sm:col-span-2">
            <label htmlFor="rdr-name" className="mb-1 block text-xs font-semibold text-biblio-ink">Nombre completo *</label>
            <input id="rdr-name" type="text" onInput={onLettersOnlyInput} {...register('fullName')} className="input-field" />
            {errors.fullName && <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>}
          </div>
          <div>
            <label htmlFor="rdr-doc" className="mb-1 block text-xs font-semibold text-biblio-ink">Documento de identidad *</label>
            <input id="rdr-doc" type="text" inputMode="numeric" maxLength={20} onInput={onDigitsOnlyInput} {...register('documentId')} className="input-field" />
            {errors.documentId && <p className="mt-1 text-xs text-red-600">{errors.documentId.message}</p>}
          </div>
          <div>
            <label htmlFor="rdr-phone" className="mb-1 block text-xs font-semibold text-biblio-ink">Teléfono</label>
            <input id="rdr-phone" type="tel" inputMode="numeric" maxLength={15} onInput={onDigitsOnlyInput} {...register('phone')} className="input-field" />
            {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="rdr-email" className="mb-1 block text-xs font-semibold text-biblio-ink">Correo electrónico *</label>
            <input id="rdr-email" type="email" {...register('email')} className="input-field" />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="rdr-address" className="mb-1 block text-xs font-semibold text-biblio-ink">Dirección</label>
            <input id="rdr-address" {...register('address')} className="input-field" />
          </div>
          <div>
            <label htmlFor="rdr-status" className="mb-1 block text-xs font-semibold text-biblio-ink">Estado</label>
            <select id="rdr-status" {...register('status')} className="input-field">
              <option value="ACTIVO">Activo</option>
              <option value="SUSPENDIDO">Suspendido</option>
            </select>
          </div>
          <div>
            <label htmlFor="rdr-reason" className="mb-1 block text-xs font-semibold text-biblio-ink">Motivo de suspensión</label>
            <input id="rdr-reason" {...register('suspensionReason')} className="input-field" />
          </div>
          <div className="flex justify-end gap-3 pt-2 sm:col-span-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">Guardar</button>
          </div>
        </form>
      </Modal>

      {/* Modal Historial del Lector */}
      <Modal
        open={Boolean(historyData)}
        title={`Historial de ${historyData?.reader.fullName ?? ''}`}
        description={`Documento: ${historyData?.reader.documentId ?? ''} | Correo: ${historyData?.reader.email ?? ''}`}
        onClose={() => setHistoryData(null)}
        maxWidthClass="max-w-3xl"
      >
        {historyData && (
          <div className="space-y-5 text-sm">
            <div>
              <h3 className="mb-2 font-semibold text-biblio-navy">Préstamos ({historyData.loans.length})</h3>
              {historyData.loans.length === 0 ? (
                <p className="text-xs text-biblio-muted">Sin préstamos registrados.</p>
              ) : (
                <ul className="space-y-2">
                  {historyData.loans.map((l) => (
                    <li key={l.id} className="flex items-center justify-between rounded-lg border border-biblio-border p-2.5 text-xs">
                      <div>
                        <p className="font-semibold">{l.bookTitle} ({l.copyCode})</p>
                        <p className="text-biblio-muted">{l.loanCode} · Vence: {l.dueDate.slice(0, 10)}</p>
                      </div>
                      <StatusBadge status={l.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="mb-2 font-semibold text-biblio-navy">Reservas ({historyData.reservations.length})</h3>
              {historyData.reservations.length === 0 ? (
                <p className="text-xs text-biblio-muted">Sin reservas registradas.</p>
              ) : (
                <ul className="space-y-2">
                  {historyData.reservations.map((res) => (
                    <li key={res.id} className="flex items-center justify-between rounded-lg border border-biblio-border p-2.5 text-xs">
                      <span>{res.bookTitle} ({res.reservationCode})</span>
                      <StatusBadge status={res.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="mb-2 font-semibold text-biblio-navy">Multas ({historyData.fines.length})</h3>
              {historyData.fines.length === 0 ? (
                <p className="text-xs text-biblio-muted">Sin multas registradas.</p>
              ) : (
                <ul className="space-y-2">
                  {historyData.fines.map((f) => (
                    <li key={f.id} className="flex items-center justify-between rounded-lg border border-biblio-border p-2.5 text-xs">
                      <span>{f.reason} — Saldo: ${f.balance.toFixed(2)} / ${f.amount.toFixed(2)}</span>
                      <StatusBadge status={f.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
