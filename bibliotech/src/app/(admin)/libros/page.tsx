'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Search, Pencil, Trash2, Upload, BookOpen, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Author, Book, Category } from '@/types/models';
import { bookSchema } from '@/validators/schemas';
import { onDigitsOnlyInput, onIsbnInput, onLettersOnlyInput, onPublisherInput } from '@/lib/inputFilters';
import { Modal, ConfirmModal } from '@/components/ui/Modal';
import { LoadingState, EmptyState, ErrorBanner } from '@/components/ui/FeedbackStates';
import { useToast } from '@/components/ui/ToastProvider';
import { z } from 'zod';

type BookFormValues = z.input<typeof bookSchema>;

function BooksAdminContent() {
  const searchParams = useSearchParams();
  const { notify } = useToast();

  const [books, setBooks] = useState<Book[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [categoryId, setCategoryId] = useState('');
  const [sortBy, setSortBy] = useState<'title' | 'publicationYear' | 'createdAt'>('title');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [categories, setCategories] = useState<Category[]>([]);
  const [authors, setAuthors] = useState<Author[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Book | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<BookFormValues>({
    resolver: zodResolver(bookSchema),
    defaultValues: {
      isbn: '',
      title: '',
      subtitle: '',
      categoryId: '',
      authorIds: [],
      publisher: '',
      publicationYear: new Date().getFullYear(),
      language: 'Español',
      pages: '',
      edition: '',
      description: '',
      coverUrl: '',
    },
  });

  const selectedAuthorIds = watch('authorIds') ?? [];
  const currentCoverUrl = watch('coverUrl');

  const loadMeta = useCallback(async () => {
    const [catRes, autRes] = await Promise.all([fetch('/api/categories'), fetch('/api/authors')]);
    const [catData, autData] = await Promise.all([catRes.json(), autRes.json()]);
    setCategories(catData.items ?? []);
    setAuthors(autData.items ?? []);
  }, []);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: '10',
        sortBy,
        sortDir,
      });
      if (search.trim()) qs.set('search', search.trim());
      if (categoryId) qs.set('categoryId', categoryId);

      const res = await fetch(`/api/books?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error cargando libros');
      setBooks(data.items ?? []);
      setTotal(data.total ?? 0);
      setTotalPages(data.totalPages ?? 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al consultar libros');
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryId, sortBy, sortDir]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  function openCreate() {
    setEditingBook(null);
    reset({
      isbn: '',
      title: '',
      subtitle: '',
      categoryId: categories[0]?.id ?? '',
      authorIds: authors[0] ? [authors[0].id] : [],
      publisher: '',
      publicationYear: new Date().getFullYear(),
      language: 'Español',
      pages: '',
      edition: '',
      description: '',
      coverUrl: '',
    });
    setModalOpen(true);
  }

  function openEdit(book: Book) {
    setEditingBook(book);
    reset({
      isbn: book.isbn,
      title: book.title,
      subtitle: book.subtitle ?? '',
      categoryId: book.categoryId,
      authorIds: book.authorIds,
      publisher: book.publisher,
      publicationYear: book.publicationYear,
      language: book.language,
      pages: book.pages ?? '',
      edition: book.edition ?? '',
      description: book.description,
      coverUrl: book.coverUrl ?? '',
    });
    setModalOpen(true);
  }

  function toggleAuthor(authorId: string) {
    const next = selectedAuthorIds.includes(authorId)
      ? selectedAuthorIds.filter((id) => id !== authorId)
      : [...selectedAuthorIds, authorId];
    setValue('authorIds', next, { shouldValidate: true });
  }

  async function handleCoverUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/books/upload-cover', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'No se pudo subir la portada', 'error');
        return;
      }
      setValue('coverUrl', data.url);
      notify('Portada subida correctamente', 'success');
    } finally {
      setUploadingCover(false);
    }
  }

  async function onSubmit(values: BookFormValues) {
    const url = editingBook ? `/api/books/${editingBook.id}` : '/api/books';
    const method = editingBook ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'No se pudo guardar el libro', 'error');
      return;
    }
    notify(editingBook ? 'Libro actualizado' : 'Libro registrado en el catálogo', 'success');
    setModalOpen(false);
    loadBooks();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/books/${deleteTarget.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'No se pudo eliminar el libro', 'error');
        return;
      }
      notify('Libro eliminado del catálogo', 'success');
      setDeleteTarget(null);
      loadBooks();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-biblio-ink">Catálogo de Libros</h1>
          <p className="text-sm text-biblio-muted">
            Administración de títulos bibliográficos, portadas y relaciones con múltiples autores ({total} títulos).
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" />
          Registrar libro
        </button>
      </div>

      {/* Filtros y ordenación */}
      <div className="card grid grid-cols-1 gap-3 p-4 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar por título, ISBN, autor o editorial..."
            className="input-field pl-9"
          />
        </div>
        <select
          aria-label="Filtrar por categoría"
          value={categoryId}
          onChange={(e) => {
            setCategoryId(e.target.value);
            setPage(1);
          }}
          className="input-field"
        >
          <option value="">Todas las categorías</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            aria-label="Ordenar por"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'title' | 'publicationYear' | 'createdAt')}
            className="input-field"
          >
            <option value="title">Título</option>
            <option value="publicationYear">Año</option>
            <option value="createdAt">Fecha registro</option>
          </select>
          <button
            type="button"
            onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
            className="btn-secondary shrink-0 px-3"
            title="Cambiar dirección de orden"
          >
            {sortDir === 'asc' ? 'A-Z' : 'Z-A'}
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadBooks} />}

      {loading ? (
        <LoadingState message="Cargando catálogo de libros..." />
      ) : books.length === 0 ? (
        <EmptyState
          title="No se encontraron libros"
          description="Ajusta los filtros de búsqueda o registra un nuevo título en el catálogo."
          action={
            <button type="button" onClick={openCreate} className="btn-primary">
              <Plus className="h-4 w-4" /> Registrar libro
            </button>
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-biblio-border text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-biblio-muted">
                <tr>
                  <th className="px-4 py-3">Libro</th>
                  <th className="px-4 py-3">ISBN</th>
                  <th className="px-4 py-3">Autores</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Año</th>
                  <th className="px-4 py-3">Disponibilidad</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-biblio-border bg-white">
                {books.map((book) => (
                  <tr key={book.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {book.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={book.coverUrl}
                            alt={`Portada de ${book.title}`}
                            className="h-12 w-9 rounded object-cover shadow-xs"
                          />
                        ) : (
                          <div className="flex h-12 w-9 shrink-0 items-center justify-center rounded bg-biblio-navy/10 text-biblio-navy">
                            <BookOpen className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-biblio-ink">{book.title}</p>
                          <p className="text-xs text-biblio-muted">{book.publisher}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-biblio-muted">{book.isbn}</td>
                    <td className="px-4 py-3 text-xs text-biblio-ink">{(book.authorNames ?? []).join(', ')}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-biblio-navy">
                        {book.categoryName}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-biblio-muted">{book.publicationYear}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          (book.availableCopies ?? 0) > 0
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {book.availableCopies ?? 0} / {book.totalCopies ?? 0} disp.
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(book)}
                          aria-label={`Editar ${book.title}`}
                          className="rounded-lg p-1.5 text-biblio-muted hover:bg-blue-50 hover:text-biblio-primary"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(book)}
                          aria-label={`Eliminar ${book.title}`}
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

          {/* Paginación */}
          <div className="flex items-center justify-between border-t border-biblio-border bg-slate-50 px-4 py-3 text-xs text-biblio-muted">
            <span>
              Página {page} de {totalPages} ({total} libros)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn-secondary px-2.5 py-1.5 text-xs"
              >
                <ChevronLeft className="h-4 w-4" /> Anterior
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="btn-secondary px-2.5 py-1.5 text-xs"
              >
                Siguiente <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Crear / Editar Libro */}
      <Modal
        open={modalOpen}
        title={editingBook ? 'Editar Libro' : 'Registrar Nuevo Libro'}
        description="Complete los metadatos bibliográficos y asigne uno o más autores."
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
          <div>
            <label htmlFor="book-isbn" className="mb-1 block text-xs font-semibold text-biblio-ink">
              ISBN *
            </label>
            <input id="book-isbn" type="text" inputMode="numeric" onInput={onIsbnInput} {...register('isbn')} className="input-field" placeholder="978-0132350884" />
            {errors.isbn && <p className="mt-1 text-xs text-red-600">{errors.isbn.message}</p>}
          </div>

          <div>
            <label htmlFor="book-category" className="mb-1 block text-xs font-semibold text-biblio-ink">
              Categoría *
            </label>
            <select id="book-category" {...register('categoryId')} className="input-field">
              <option value="">Seleccione categoría</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {errors.categoryId && <p className="mt-1 text-xs text-red-600">{errors.categoryId.message}</p>}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="book-title" className="mb-1 block text-xs font-semibold text-biblio-ink">
              Título *
            </label>
            <input id="book-title" {...register('title')} className="input-field" placeholder="Ej. Ingeniería de Software Moderna" />
            {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title.message}</p>}
          </div>

          <div>
            <label htmlFor="book-publisher" className="mb-1 block text-xs font-semibold text-biblio-ink">
              Editorial *
            </label>
            <input id="book-publisher" type="text" onInput={onPublisherInput} {...register('publisher')} className="input-field" placeholder="Ej. O'Reilly Media" />
            {errors.publisher && <p className="mt-1 text-xs text-red-600">{errors.publisher.message}</p>}
          </div>

          <div>
            <label htmlFor="book-year" className="mb-1 block text-xs font-semibold text-biblio-ink">
              Año de publicación *
            </label>
            <input id="book-year" type="text" inputMode="numeric" maxLength={4} onInput={onDigitsOnlyInput} {...register('publicationYear')} className="input-field" />
            {errors.publicationYear && <p className="mt-1 text-xs text-red-600">{errors.publicationYear.message}</p>}
          </div>

          <div>
            <label htmlFor="book-language" className="mb-1 block text-xs font-semibold text-biblio-ink">
              Idioma
            </label>
            <input id="book-language" type="text" onInput={onLettersOnlyInput} {...register('language')} className="input-field" />
            {errors.language && <p className="mt-1 text-xs text-red-600">{errors.language.message}</p>}
          </div>

          <div>
            <label htmlFor="book-pages" className="mb-1 block text-xs font-semibold text-biblio-ink">
              Páginas
            </label>
            <input id="book-pages" type="text" inputMode="numeric" maxLength={5} onInput={onDigitsOnlyInput} {...register('pages')} className="input-field" />
            {errors.pages && <p className="mt-1 text-xs text-red-600">{errors.pages.message}</p>}
          </div>

          <div className="sm:col-span-2">
            <span className="mb-1 block text-xs font-semibold text-biblio-ink">
              Autores * (puede seleccionar múltiples)
            </span>
            <div className="grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto rounded-lg border border-slate-300 p-2.5 sm:grid-cols-2">
              {authors.map((author) => (
                <label key={author.id} className="flex cursor-pointer items-center gap-2 text-xs text-biblio-ink">
                  <input
                    type="checkbox"
                    checked={selectedAuthorIds.includes(author.id)}
                    onChange={() => toggleAuthor(author.id)}
                    className="rounded border-slate-300 text-biblio-primary"
                  />
                  <span>{author.fullName}</span>
                </label>
              ))}
            </div>
            {errors.authorIds && <p className="mt-1 text-xs text-red-600">{errors.authorIds.message}</p>}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="book-description" className="mb-1 block text-xs font-semibold text-biblio-ink">
              Descripción / Sinopsis *
            </label>
            <textarea id="book-description" rows={3} {...register('description')} className="input-field" />
            {errors.description && <p className="mt-1 text-xs text-red-600">{errors.description.message}</p>}
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-biblio-ink">Portada del libro (JPG/PNG/WEBP, máx. 3 MB)</label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="btn-secondary cursor-pointer">
                <Upload className="h-4 w-4" />
                {uploadingCover ? 'Subiendo...' : 'Subir portada'}
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleCoverUpload} className="hidden" />
              </label>
              {currentCoverUrl && (
                <span className="truncate text-xs text-emerald-700">Portada lista: {currentCoverUrl}</span>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-biblio-border pt-4 sm:col-span-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? 'Guardando...' : editingBook ? 'Actualizar libro' : 'Guardar libro'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Eliminar libro"
        message={`¿Seguro que deseas eliminar "${deleteTarget?.title ?? ''}"? Esta acción solo se permite si no posee ejemplares ni reservas históricas.`}
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export default function BooksAdminPage() {
  return (
    <Suspense fallback={<LoadingState message="Cargando catálogo de libros..." />}>
      <BooksAdminContent />
    </Suspense>
  );
}
