'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Search, Pencil, Trash2 } from 'lucide-react';
import type { Author } from '@/types/models';
import { authorSchema } from '@/validators/schemas';
import { onAuthorNameInput, onDigitsOnlyInput, onLettersHyphenInput } from '@/lib/inputFilters';
import { Modal, ConfirmModal } from '@/components/ui/Modal';
import { LoadingState, EmptyState, ErrorBanner } from '@/components/ui/FeedbackStates';
import { useToast } from '@/components/ui/ToastProvider';
import { z } from 'zod';

type AuthorFormValues = z.input<typeof authorSchema>;

export default function AuthorsAdminPage() {
  const { notify } = useToast();
  const [authors, setAuthors] = useState<Author[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Author | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Author | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AuthorFormValues>({ resolver: zodResolver(authorSchema) });

  const loadAuthors = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await fetch(`/api/authors${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error cargando autores');
      setAuthors(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadAuthors();
  }, [loadAuthors]);

  function openCreate() {
    setEditing(null);
    reset({ fullName: '', nationality: '', birthYear: '', biography: '' });
    setModalOpen(true);
  }

  function openEdit(author: Author) {
    setEditing(author);
    reset({
      fullName: author.fullName,
      nationality: author.nationality ?? '',
      birthYear: author.birthYear ?? '',
      biography: author.biography ?? '',
    });
    setModalOpen(true);
  }

  async function onSubmit(values: AuthorFormValues) {
    const url = editing ? `/api/authors/${editing.id}` : '/api/authors';
    const method = editing ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'No se pudo guardar el autor', 'error');
      return;
    }
    notify(editing ? 'Autor actualizado' : 'Autor registrado', 'success');
    setModalOpen(false);
    loadAuthors();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const res = await fetch(`/api/authors/${deleteTarget.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'No se pudo eliminar', 'error');
      return;
    }
    notify('Autor eliminado', 'success');
    setDeleteTarget(null);
    loadAuthors();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-biblio-ink">Autores</h1>
          <p className="text-sm text-biblio-muted">Registro y mantenimiento de autores relacionados con los libros del catálogo.</p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" /> Registrar autor
        </button>
      </div>

      <div className="card p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar autor por nombre o nacionalidad..."
            className="input-field pl-9"
          />
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadAuthors} />}
      {loading ? (
        <LoadingState message="Cargando autores..." />
      ) : authors.length === 0 ? (
        <EmptyState title="No hay autores registrados" description="Agrega un autor para vincularlo a los títulos del catálogo." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-biblio-border text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-biblio-muted">
              <tr>
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">Nacionalidad</th>
                <th className="px-4 py-3">Año nac.</th>
                <th className="px-4 py-3">Libros asociados</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-biblio-border">
              {authors.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-biblio-ink">{a.fullName}</td>
                  <td className="px-4 py-3 text-biblio-muted">{a.nationality ?? '-'}</td>
                  <td className="px-4 py-3 text-biblio-muted">{a.birthYear ?? '-'}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-biblio-primary">
                      {a.bookCount ?? 0} libro(s)
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1">
                      <button type="button" onClick={() => openEdit(a)} aria-label={`Editar ${a.fullName}`} className="rounded-lg p-1.5 text-biblio-muted hover:bg-blue-50 hover:text-biblio-primary">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => setDeleteTarget(a)} aria-label={`Eliminar ${a.fullName}`} className="rounded-lg p-1.5 text-biblio-muted hover:bg-red-50 hover:text-red-600">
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

      <Modal open={modalOpen} title={editing ? 'Editar Autor' : 'Registrar Autor'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="aut-name" className="mb-1 block text-xs font-semibold text-biblio-ink">Nombre completo *</label>
            <input id="aut-name" type="text" onInput={onAuthorNameInput} {...register('fullName')} className="input-field" />
            {errors.fullName && <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="aut-nat" className="mb-1 block text-xs font-semibold text-biblio-ink">Nacionalidad</label>
              <input id="aut-nat" type="text" onInput={onLettersHyphenInput} {...register('nationality')} className="input-field" />
              {errors.nationality && <p className="mt-1 text-xs text-red-600">{errors.nationality.message}</p>}
            </div>
            <div>
              <label htmlFor="aut-year" className="mb-1 block text-xs font-semibold text-biblio-ink">Año de nacimiento</label>
              <input id="aut-year" type="text" inputMode="numeric" maxLength={4} onInput={onDigitsOnlyInput} {...register('birthYear')} className="input-field" />
              {errors.birthYear && <p className="mt-1 text-xs text-red-600">{errors.birthYear.message}</p>}
            </div>
          </div>
          <div>
            <label htmlFor="aut-bio" className="mb-1 block text-xs font-semibold text-biblio-ink">Biografía</label>
            <textarea id="aut-bio" rows={3} {...register('biography')} className="input-field" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">Guardar</button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Eliminar autor"
        message={`¿Seguro que deseas eliminar a ${deleteTarget?.fullName ?? ''}? Solo se permite si no tiene libros asociados.`}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
