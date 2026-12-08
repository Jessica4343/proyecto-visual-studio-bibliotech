'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Search, Pencil, Trash2 } from 'lucide-react';
import type { Book, Copy, CopyStatus } from '@/types/models';
import { copySchema } from '@/validators/schemas';
import { Modal, ConfirmModal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LoadingState, EmptyState, ErrorBanner } from '@/components/ui/FeedbackStates';
import { useToast } from '@/components/ui/ToastProvider';
import { z } from 'zod';

type CopyFormValues = z.input<typeof copySchema>;

export default function CopiesAdminPage() {
  const { notify } = useToast();
  const [copies, setCopies] = useState<Copy[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Copy | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Copy | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CopyFormValues>({
    resolver: zodResolver(copySchema),
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);

      const [cRes, bRes] = await Promise.all([
        fetch(`/api/copies?${qs.toString()}`),
        fetch('/api/books?page=1&pageSize=100'),
      ]);
      const [cData, bData] = await Promise.all([cRes.json(), bRes.json()]);
      if (!cRes.ok) throw new Error(cData.error || 'Error cargando ejemplares');
      setCopies(cData.items ?? []);
      setBooks(bData.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de carga');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openCreate() {
    setEditing(null);
    reset({
      bookId: books[0]?.id ?? '',
      code: `BT-${String(copies.length + 101).padStart(5, '0')}`,
      status: 'DISPONIBLE',
      location: 'Sala A - Estante 1',
      acquisitionDate: new Date().toISOString().slice(0, 10),
      notes: '',
    });
    setModalOpen(true);
  }

  function openEdit(copy: Copy) {
    setEditing(copy);
    reset({
      bookId: copy.bookId,
      code: copy.code,
      status: copy.status,
      location: copy.location,
      acquisitionDate: copy.acquisitionDate,
      notes: copy.notes ?? '',
    });
    setModalOpen(true);
  }

  async function onSubmit(values: CopyFormValues) {
    const url = editing ? `/api/copies/${editing.id}` : '/api/copies';
    const method = editing ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'No se pudo guardar el ejemplar', 'error');
      return;
    }
    notify(editing ? 'Ejemplar actualizado' : 'Ejemplar registrado', 'success');
    setModalOpen(false);
    loadData();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const res = await fetch(`/api/copies/${deleteTarget.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'No se pudo eliminar', 'error');
      return;
    }
    notify('Ejemplar eliminado', 'success');
    setDeleteTarget(null);
    loadData();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-biblio-ink">Inventario de Ejemplares</h1>
          <p className="text-sm text-biblio-muted">
            Control individual por código único, ubicación física y estado operativo ({copies.length} ejemplares).
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" /> Nuevo ejemplar
        </button>
      </div>

      <div className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por código BT-..., título o ubicación..."
            className="input-field pl-9"
          />
        </div>
        <select
          aria-label="Filtrar por estado"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field"
        >
          <option value="">Todos los estados</option>
          {(['DISPONIBLE', 'PRESTADO', 'RESERVADO', 'MANTENIMIENTO', 'PERDIDO'] as CopyStatus[]).map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {loading ? (
        <LoadingState message="Cargando ejemplares..." />
      ) : copies.length === 0 ? (
        <EmptyState title="Sin ejemplares" description="No hay ejemplares que coincidan con el filtro actual." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-biblio-border text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-biblio-muted">
              <tr>
                <th className="px-4 py-3">Código</th>
                <th className="px-4 py-3">Libro</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Ubicación</th>
                <th className="px-4 py-3">Adquisición</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-biblio-border">
              {copies.map((copy) => (
                <tr key={copy.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-semibold text-biblio-navy">{copy.code}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-biblio-ink">{copy.bookTitle}</p>
                    <p className="text-xs text-biblio-muted">{copy.bookIsbn}</p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={copy.status} />
                  </td>
                  <td className="px-4 py-3 text-biblio-muted">{copy.location}</td>
                  <td className="px-4 py-3 text-biblio-muted">{copy.acquisitionDate}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(copy)}
                        aria-label={`Editar ejemplar ${copy.code}`}
                        className="rounded-lg p-1.5 text-biblio-muted hover:bg-blue-50 hover:text-biblio-primary"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(copy)}
                        aria-label={`Eliminar ejemplar ${copy.code}`}
                        className="rounded-lg p-1.5 text-biblio-muted hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} title={editing ? 'Editar Ejemplar' : 'Registrar Ejemplar'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="copy-book" className="mb-1 block text-xs font-semibold text-biblio-ink">
              Libro relacionado *
            </label>
            <select id="copy-book" {...register('bookId')} disabled={Boolean(editing)} className="input-field">
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title} ({b.isbn})
                </option>
              ))}
            </select>
            {errors.bookId && <p className="mt-1 text-xs text-red-600">{errors.bookId.message}</p>}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="copy-code" className="mb-1 block text-xs font-semibold text-biblio-ink">
                Código único *
              </label>
              <input id="copy-code" {...register('code')} className="input-field" />
              {errors.code && <p className="mt-1 text-xs text-red-600">{errors.code.message}</p>}
            </div>
            <div>
              <label htmlFor="copy-status" className="mb-1 block text-xs font-semibold text-biblio-ink">
                Estado *
              </label>
              <select id="copy-status" {...register('status')} className="input-field">
                <option value="DISPONIBLE">Disponible</option>
                <option value="PRESTADO">Prestado</option>
                <option value="RESERVADO">Reservado</option>
                <option value="MANTENIMIENTO">En mantenimiento</option>
                <option value="PERDIDO">Perdido</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="copy-location" className="mb-1 block text-xs font-semibold text-biblio-ink">
                Ubicación física *
              </label>
              <input id="copy-location" {...register('location')} className="input-field" />
              {errors.location && <p className="mt-1 text-xs text-red-600">{errors.location.message}</p>}
            </div>
            <div>
              <label htmlFor="copy-date" className="mb-1 block text-xs font-semibold text-biblio-ink">
                Fecha de adquisición *
              </label>
              <input id="copy-date" type="date" {...register('acquisitionDate')} className="input-field" />
              {errors.acquisitionDate && <p className="mt-1 text-xs text-red-600">{errors.acquisitionDate.message}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="copy-notes" className="mb-1 block text-xs font-semibold text-biblio-ink">
              Observaciones
            </label>
            <textarea id="copy-notes" rows={2} {...register('notes')} className="input-field" />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? 'Guardando...' : 'Guardar ejemplar'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Eliminar ejemplar"
        message={`¿Deseas eliminar el ejemplar ${deleteTarget?.code ?? ''}? Solo es posible si no tiene préstamos históricos.`}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
