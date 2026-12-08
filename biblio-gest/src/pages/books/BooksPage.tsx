import React, { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  BookOpen,
  Edit3,
  Eye,
  History,
  Loader2,
  Plus,
  Power,
  Search,
  Upload,
} from 'lucide-react';
import { z } from 'zod';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { bookSchema } from '../../schemas/bibliogestSchemas';
import { catalogService } from '../../services/catalogService';
import type { Author, Book, Category, Publisher } from '../../types/bibliogest';
import { formatDateDDMMAAAA } from '../../utils/formatters';
import {
  Card,
  EmptyState,
  Modal,
  PageHeader,
  Pagination,
  StatusBadge,
} from '../../components/ui/UiPrimitives';

type BookFormValues = z.infer<typeof bookSchema>;

const PAGE_SIZE = 10;

export function BooksPage() {
  const { showToast } = useToast();
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [authors, setAuthors] = useState<Author[]>([]);
  const [publishers, setPublishers] = useState<Publisher[]>([]);
  const [loading, setLoading] = useState(true);

  // Búsqueda, filtros, orden y paginación
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available' | 'unavailable'>('all');
  const [sortBy, setSortBy] = useState<'title' | 'year' | 'available'>('title');
  const [page, setPage] = useState(1);

  // Modales
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  const [detailBook, setDetailBook] = useState<Book | null>(null);
  const [loanHistory, setLoanHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const form = useForm<BookFormValues>({
    resolver: zodResolver(bookSchema),
    defaultValues: {
      isbn: '',
      title: '',
      subtitle: '',
      description: '',
      category_id: '',
      publisher_id: '',
      author_ids: [],
      publication_year: 2024,
      pages: 200,
      language: 'Español',
      physical_location: 'Estantería General',
      cover_url: '',
      is_active: true,
      initial_copies_count: 1,
    },
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [b, c, a, p] = await Promise.all([
        catalogService.listBooks(),
        catalogService.listCategories(),
        catalogService.listAuthors(),
        catalogService.listPublishers(),
      ]);
      setBooks(b);
      setCategories(c);
      setAuthors(a);
      setPublishers(p);
    } catch (err) {
      showToast('Error al cargar catálogo de libros', 'error', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = books.filter((b) => {
      if (categoryFilter && b.category_id !== categoryFilter) return false;
      if (availabilityFilter === 'available' && b.available_copies <= 0) return false;
      if (availabilityFilter === 'unavailable' && b.available_copies > 0) return false;
      if (!q) return true;
      const authorsText = (b.authors || []).map((a) => `${a.first_name} ${a.last_name}`).join(' ').toLowerCase();
      return (
        b.title.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q) ||
        authorsText.includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'year') return (b.publication_year || 0) - (a.publication_year || 0);
      if (sortBy === 'available') return b.available_copies - a.available_copies;
      return a.title.localeCompare(b.title);
    });
  }, [books, search, categoryFilter, availabilityFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openCreateModal = () => {
    setEditingBook(null);
    form.reset({
      isbn: '',
      title: '',
      subtitle: '',
      description: '',
      category_id: categories.find((c) => c.is_active)?.id || '',
      publisher_id: publishers.find((p) => p.is_active)?.id || '',
      author_ids: [],
      publication_year: 2024,
      pages: 200,
      language: 'Español',
      physical_location: 'Estantería General',
      cover_url: '',
      is_active: true,
      initial_copies_count: 1,
    });
    setModalOpen(true);
  };

  const openEditModal = (book: Book) => {
    setEditingBook(book);
    form.reset({
      isbn: book.isbn,
      title: book.title,
      subtitle: book.subtitle || '',
      description: book.description || '',
      category_id: book.category_id,
      publisher_id: book.publisher_id,
      author_ids: (book.authors || []).map((a) => a.id),
      publication_year: book.publication_year ?? null,
      pages: book.pages ?? null,
      language: book.language,
      physical_location: book.physical_location,
      cover_url: book.cover_url || '',
      is_active: book.is_active,
      initial_copies_count: 0,
    });
    setModalOpen(true);
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const publicUrl = await catalogService.uploadMediaFile(file, 'covers');
      form.setValue('cover_url', publicUrl);
      showToast('Portada subida a Supabase Storage', 'success');
    } catch (err) {
      showToast('Error al subir portada', 'error', getErrorMessage(err));
    } finally {
      setUploadingCover(false);
    }
  };

  const onSubmit = async (values: BookFormValues) => {
    setSaving(true);
    try {
      if (editingBook) {
        await catalogService.updateBook(editingBook.id, {
          ...values,
          subtitle: values.subtitle || undefined,
          description: values.description || undefined,
          cover_url: values.cover_url || undefined,
        });
        showToast('Libro actualizado correctamente', 'success');
      } else {
        await catalogService.createBook({
          ...values,
          subtitle: values.subtitle || undefined,
          description: values.description || undefined,
          cover_url: values.cover_url || undefined,
        });
        showToast('Libro registrado correctamente', 'success');
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      showToast('No se pudo guardar el libro', 'error', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (book: Book) => {
    try {
      await catalogService.toggleBookActive(book.id, !book.is_active);
      showToast(book.is_active ? 'Libro desactivado lógicamente' : 'Libro reactivado', 'info');
      await loadAll();
    } catch (err) {
      showToast('Error al cambiar estado', 'error', getErrorMessage(err));
    }
  };

  const openDetails = async (book: Book) => {
    setDetailBook(book);
    setLoadingHistory(true);
    try {
      const history = await catalogService.getBookLoanHistory(book.id);
      setLoanHistory(history);
    } catch (err) {
      showToast('Error al consultar historial', 'error', getErrorMessage(err));
    } finally {
      setLoadingHistory(false);
    }
  };

  const selectedAuthorIds = form.watch('author_ids');
  const toggleAuthorSelection = (authorId: string) => {
    const current = selectedAuthorIds || [];
    const next = current.includes(authorId)
      ? current.filter((id) => id !== authorId)
      : [...current, authorId];
    form.setValue('author_ids', next, { shouldValidate: true });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Catálogo de Libros"
        description="Administra fichas bibliográficas, múltiples autores, portadas y disponibilidad calculada por ejemplares físicos."
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-4 py-2.5 text-sm font-semibold shadow-sm"
          >
            <Plus className="h-4 w-4" /> Registrar Libro
          </button>
        }
      />

      {/* Filtros */}
      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar por título, ISBN o autor..."
              className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Todas las categorías</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={availabilityFilter}
              onChange={(e) => {
                setAvailabilityFilter(e.target.value as 'all' | 'available' | 'unavailable');
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="all">Disponibilidad: Todas</option>
              <option value="available">Con disponibles</option>
              <option value="unavailable">Sin disponibles</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'title' | 'year' | 'available')}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="title">Orden: Título A-Z</option>
              <option value="year">Orden: Año</option>
              <option value="available">Orden: Disponibles</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Tabla */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-biblio-600" />
          </div>
        ) : paginated.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-7 w-7" />}
            title="Sin libros que coincidan"
            description="Registra un nuevo libro o limpia los filtros de búsqueda."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Libro / ISBN</th>
                  <th className="px-4 py-3">Autores</th>
                  <th className="px-4 py-3">Categoría / Editorial</th>
                  <th className="px-4 py-3">Ubicación</th>
                  <th className="px-4 py-3 text-center">Ejemplares</th>
                  <th className="px-4 py-3 text-center">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginated.map((book) => (
                  <tr key={book.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {book.cover_url ? (
                          <img src={book.cover_url} alt={book.title} className="h-12 w-9 object-cover rounded border" />
                        ) : (
                          <div className="h-12 w-9 rounded bg-biblio-900 text-sky-300 flex items-center justify-center shrink-0">
                            <BookOpen className="h-4 w-4" />
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-biblio-900">{book.title}</p>
                          <p className="text-xs text-slate-500">ISBN: {book.isbn}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {(book.authors || []).map((a) => `${a.first_name} ${a.last_name}`).join(', ') || '-'}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-medium text-slate-800">{book.category?.name}</p>
                      <p className="text-slate-500">{book.publisher?.name}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{book.physical_location}</td>
                    <td className="px-4 py-3 text-center text-xs">
                      <span className="font-bold text-emerald-700">{book.available_copies}</span>
                      <span className="text-slate-400"> / {book.total_copies}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <StatusBadge
                        label={book.is_active ? 'Activo' : 'Inactivo'}
                        variant={book.is_active ? 'success' : 'neutral'}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDetails(book)}
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-sky-50 hover:text-biblio-700"
                          title="Detalles e historial"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(book)}
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-sky-50 hover:text-biblio-700"
                          title="Editar"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(book)}
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-amber-50 hover:text-amber-700"
                          title={book.is_active ? 'Desactivar libro' : 'Reactivar libro'}
                        >
                          <Power className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      </Card>

      {/* Modal Crear / Editar Libro */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingBook ? 'Editar Libro' : 'Registrar Nuevo Libro'}
        subtitle="La disponibilidad real se calcula automáticamente desde los ejemplares físicos en Inventario."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ISBN (10 o 13 dígitos) *</label>
              <input type="text" {...form.register('isbn')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              {form.formState.errors.isbn && <p className="text-xs text-rose-600 mt-1">{form.formState.errors.isbn.message}</p>}
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Título *</label>
              <input type="text" {...form.register('title')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              {form.formState.errors.title && <p className="text-xs text-rose-600 mt-1">{form.formState.errors.title.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subtítulo</label>
              <input type="text" {...form.register('subtitle')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ubicación física *</label>
              <input type="text" {...form.register('physical_location')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Categoría *</label>
              <select {...form.register('category_id')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
                <option value="">Seleccionar...</option>
                {categories.filter((c) => c.is_active || c.id === editingBook?.category_id).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              {form.formState.errors.category_id && <p className="text-xs text-rose-600 mt-1">{form.formState.errors.category_id.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Editorial *</label>
              <select {...form.register('publisher_id')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
                <option value="">Seleccionar...</option>
                {publishers.filter((p) => p.is_active || p.id === editingBook?.publisher_id).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              {form.formState.errors.publisher_id && <p className="text-xs text-rose-600 mt-1">{form.formState.errors.publisher_id.message}</p>}
            </div>
          </div>

          {/* Selección múltiple de autores */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Autor o Autores *</label>
            <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-300 p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-slate-50">
              {authors.filter((a) => a.is_active || selectedAuthorIds?.includes(a.id)).map((author) => {
                const checked = selectedAuthorIds?.includes(author.id) || false;
                return (
                  <label key={author.id} className="flex items-center gap-2 text-xs cursor-pointer rounded-lg px-2 py-1 hover:bg-white">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAuthorSelection(author.id)}
                      className="rounded border-slate-300 text-biblio-600"
                    />
                    <span>{author.first_name} {author.last_name}</span>
                  </label>
                );
              })}
            </div>
            {form.formState.errors.author_ids && (
              <p className="text-xs text-rose-600 mt-1">{form.formState.errors.author_ids.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Año pub.</label>
              <input type="number" {...form.register('publication_year')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Páginas</label>
              <input type="number" {...form.register('pages')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Idioma *</label>
              <input type="text" {...form.register('language')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            {!editingBook && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Ejemplares iniciales</label>
                <input type="number" min={0} max={50} {...form.register('initial_copies_count')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Portada (URL o subir archivo)</label>
            <div className="flex gap-2 items-center">
              <input type="text" {...form.register('cover_url')} placeholder="https://..." className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-semibold cursor-pointer">
                {uploadingCover ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                Subir
                <input type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Descripción / Sinopsis</label>
            <textarea rows={3} {...form.register('description')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingBook ? 'Guardar cambios' : 'Registrar libro'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Detalle e Historial de Préstamos */}
      <Modal
        open={Boolean(detailBook)}
        onClose={() => setDetailBook(null)}
        title={detailBook?.title || ''}
        subtitle={`ISBN ${detailBook?.isbn || ''}`}
      >
        {detailBook && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border text-xs">
              <div><span className="text-slate-500">Total ejemplares:</span> <strong>{detailBook.total_copies}</strong></div>
              <div><span className="text-slate-500">Disponibles:</span> <strong className="text-emerald-700">{detailBook.available_copies}</strong></div>
              <div><span className="text-slate-500">Prestados:</span> <strong className="text-biblio-700">{detailBook.loaned_copies}</strong></div>
            </div>
            <p className="text-xs text-slate-600">{detailBook.description || 'Sin descripción.'}</p>

            <div>
              <h3 className="text-xs font-bold uppercase text-biblio-900 flex items-center gap-1.5 mb-2">
                <History className="h-4 w-4" /> Historial de Préstamos del Libro
              </h3>
              {loadingHistory ? (
                <Loader2 className="h-5 w-5 animate-spin text-biblio-600" />
              ) : loanHistory.length === 0 ? (
                <p className="text-xs text-slate-500">Este libro aún no registra préstamos.</p>
              ) : (
                <div className="divide-y border rounded-xl text-xs max-h-60 overflow-y-auto">
                  {loanHistory.map((item) => (
                    <div key={item.id} className="p-2.5 flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-biblio-900">
                          {item.loan?.loan_code} • Ejemplar {item.copy?.copy_code}
                        </p>
                        <p className="text-slate-500">
                          {item.loan?.reader?.first_name} {item.loan?.reader?.last_name} • Préstamo: {formatDateDDMMAAAA(item.loan?.loan_date)}
                        </p>
                      </div>
                      <StatusBadge label={item.status} variant={item.status === 'devuelto' ? 'success' : 'info'} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
