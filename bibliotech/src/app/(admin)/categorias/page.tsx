'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import type { Category } from '@/types/models';
import { categorySchema } from '@/validators/schemas';
import { onLettersOnlyInput } from '@/lib/inputFilters';
import { Modal, ConfirmModal } from '@/components/ui/Modal';
import { LoadingState, EmptyState, ErrorBanner } from '@/components/ui/FeedbackStates';
import { useToast } from '@/components/ui/ToastProvider';
import { z } from 'zod';

type CategoryFormValues = z.input<typeof categorySchema>;

export default function CategoriesAdminPage() {
  const { notify } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues>({ resolver: zodResolver(categorySchema) });

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/categories');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error cargando categorías');
      setCategories(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  function openCreate() {
    setEditing(null);
    reset({ name: '', description: '' });
    setModalOpen(true);
  }

  function openEdit(cat: Category) {
    setEditing(cat);
    reset({ name: cat.name, description: cat.description ?? '' });
    setModalOpen(true);
  }

  async function onSubmit(values: CategoryFormValues) {
    const url = editing ? `/api/categories/${editing.id}` : '/api/categories';
    const method = editing ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Error al guardar', 'error');
      return;
    }
    notify(editing ? 'Categoría actualizada' : 'Categoría creada', 'success');
    setModalOpen(false);
    loadCategories();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const res = await fetch(`/api/categories/${deleteTarget.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'No se pudo eliminar la categoría', 'error');
      return;
    }
    notify('Categoría eliminada', 'success');
    setDeleteTarget(null);
    loadCategories();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-biblio-ink">Categorías Temáticas</h1>
          <p className="text-sm text-biblio-muted">Clasificación del acervo. Solo pueden eliminarse categorías sin libros asociados.</p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" /> Nueva categoría
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadCategories} />}
      {loading ? (
        <LoadingState message="Cargando categorías..." />
      ) : categories.length === 0 ? (
        <EmptyState title="Sin categorías" description="Crea categorías temáticas para clasificar tus libros." />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {categories.map((cat) => (
            <div key={cat.id} className="card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold text-biblio-ink">{cat.name}</h2>
                  <span className="rounded-full bg-biblio-bg px-2.5 py-0.5 text-xs font-semibold text-biblio-navy">
                    {cat.bookCount ?? 0} libro(s)
                  </span>
                </div>
                <p className="mt-2 text-xs text-biblio-muted">{cat.description || 'Sin descripción registrada.'}</p>
              </div>
              <div className="mt-4 flex justify-end gap-2 border-t border-biblio-border pt-3">
                <button type="button" onClick={() => openEdit(cat)} className="btn-secondary px-3 py-1.5 text-xs">
                  <Pencil className="h-3.5 w-3.5" /> Editar
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(cat)}
                  className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title={editing ? 'Editar Categoría' : 'Nueva Categoría'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="cat-name" className="mb-1 block text-xs font-semibold text-biblio-ink">Nombre *</label>
            <input id="cat-name" type="text" onInput={onLettersOnlyInput} {...register('name')} className="input-field" />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
          </div>
          <div>
            <label htmlFor="cat-desc" className="mb-1 block text-xs font-semibold text-biblio-ink">Descripción</label>
            <textarea id="cat-desc" rows={3} {...register('description')} className="input-field" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">Guardar</button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Eliminar categoría"
        message={`¿Deseas eliminar "${deleteTarget?.name ?? ''}"? El sistema bloqueará la eliminación si existen libros dependientes.`}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
