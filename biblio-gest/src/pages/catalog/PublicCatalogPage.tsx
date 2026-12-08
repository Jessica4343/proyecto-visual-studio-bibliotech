import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CalendarClock,
  Clock,
  Info,
  Loader2,
  LogIn,
  MapPin,
  Phone,
  Search,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { catalogService } from '../../services/catalogService';
import { circulationService } from '../../services/circulationService';
import { settingsAndAdminService } from '../../services/settingsAndAdminService';
import type { Book, Category, LibrarySettings } from '../../types/bibliogest';
import { Card, EmptyState, Modal, Pagination, StatusBadge, SupabaseSetupNotice } from '../../components/ui/UiPrimitives';

const PAGE_SIZE = 9;

export function PublicCatalogPage() {
  const { isConfigured, profile, role, reader } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<LibrarySettings | null>(null);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [availability, setAvailability] = useState<'all' | 'available'>('all');
  const [page, setPage] = useState(1);

  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [reserving, setReserving] = useState(false);

  useEffect(() => {
    if (!isConfigured) {
      setLoading(false);
      return;
    }

    Promise.all([
      catalogService.listBooks({ onlyActive: true }),
      catalogService.listCategories(true),
      settingsAndAdminService.getLibrarySettings(),
    ])
      .then(([b, c, s]) => {
        setBooks(b);
        setCategories(c);
        setSettings(s);
      })
      .catch((err) => showToast('Error al cargar el catálogo', 'error', getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [isConfigured, showToast]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books.filter((b) => {
      if (categoryId && b.category_id !== categoryId) return false;
      if (availability === 'available' && b.available_copies <= 0) return false;
      if (!q) return true;
      const authorsText = (b.authors || []).map((a) => `${a.first_name} ${a.last_name}`).join(' ').toLowerCase();
      return (
        b.title.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q) ||
        authorsText.includes(q) ||
        (b.category?.name || '').toLowerCase().includes(q)
      );
    });
  }, [books, search, categoryId, availability]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleReserveBook = async (book: Book) => {
    if (!profile) {
      showToast('Inicia sesión para reservar', 'info', 'Debes acceder con tu cuenta de Lector para solicitar reservas.');
      navigate('/login');
      return;
    }
    if (role !== 'reader' || !reader) {
      showToast('Usa el módulo de Reservas', 'info', 'El personal bibliotecario gestiona reservas asignando el lector desde el módulo Reservas.');
      navigate('/reservas');
      return;
    }

    setReserving(true);
    try {
      const res = await circulationService.createReservation({ bookId: book.id });
      showToast(
        res.status === 'disponible_retiro' ? '¡Reserva lista para retirar!' : 'Reserva registrada en lista de espera',
        'success'
      );
      setSelectedBook(null);
      const updated = await catalogService.listBooks({ onlyActive: true });
      setBooks(updated);
    } catch (err) {
      showToast('No se pudo crear la reserva', 'error', getErrorMessage(err));
    } finally {
      setReserving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Encabezado Público */}
      <header className="bg-biblio-900 text-white shadow-soft">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center">
              <BookOpen className="h-5 w-5 text-sky-300" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">
                {settings?.library_name || 'BiblioGest — Catálogo Público'}
              </h1>
              <p className="text-xs text-sky-200">Consulta bibliográfica abierta • Ecuador</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {profile ? (
              <Link
                to={role === 'reader' ? '/prestamos' : '/dashboard'}
                className="rounded-xl bg-biblio-600 hover:bg-biblio-500 px-4 py-2 text-sm font-semibold text-white transition-colors"
              >
                Ir a mi panel
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-white text-biblio-900 hover:bg-sky-50 px-4 py-2 text-sm font-semibold transition-colors"
              >
                <LogIn className="h-4 w-4" /> Iniciar sesión
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 flex-1 space-y-6">
        {!isConfigured && <SupabaseSetupNotice />}

        {/* Información de la Biblioteca */}
        {settings && (
          <Card className="p-5 bg-gradient-to-r from-white to-sky-50/70 border-sky-100">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm text-slate-700">
              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-biblio-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-biblio-900">Ubicación</p>
                  <p>{settings.address}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="h-4 w-4 text-biblio-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-biblio-900">Horario de atención</p>
                  <p>{settings.opening_hours}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="h-4 w-4 text-biblio-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-biblio-900">Contacto</p>
                  <p>{settings.phone} • {settings.email}</p>
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* Buscador y Filtros */}
        <Card className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6 relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Buscar por título, ISBN o autor..."
                className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm focus:border-biblio-600 focus:outline-none"
              />
            </div>
            <div className="md:col-span-3">
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Todas las categorías</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <select
                value={availability}
                onChange={(e) => {
                  setAvailability(e.target.value as 'all' | 'available');
                  setPage(1);
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="all">Toda disponibilidad</option>
                <option value="available">Solo con ejemplares disponibles</option>
              </select>
            </div>
          </div>
        </Card>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-biblio-600" />
          </div>
        ) : paginated.length === 0 ? (
          <Card>
            <EmptyState
              icon={<BookOpen className="h-7 w-7" />}
              title="No se encontraron libros"
              description="Ajusta los filtros de búsqueda o verifica la conexión a la base de datos."
            />
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {paginated.map((book) => (
                <Card key={book.id} className="overflow-hidden flex flex-col hover:shadow-soft transition-shadow">
                  <div className="p-5 flex gap-4 flex-1">
                    {book.cover_url ? (
                      <img
                        src={book.cover_url}
                        alt={book.title}
                        className="w-20 h-28 object-cover rounded-xl border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-20 h-28 rounded-xl bg-gradient-to-br from-biblio-900 to-biblio-700 text-white flex flex-col items-center justify-center p-2 text-center shrink-0">
                        <BookOpen className="h-6 w-6 text-sky-300 mb-1" />
                        <span className="text-[10px] font-medium line-clamp-2">{book.category?.name || 'Libro'}</span>
                      </div>
                    )}
                    <div className="min-w-0 flex-1 flex flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11px] font-semibold text-biblio-600 uppercase tracking-wide truncate">
                          {book.category?.name}
                        </span>
                        <StatusBadge
                          label={book.available_copies > 0 ? `${book.available_copies} disp.` : 'Sin stock'}
                          variant={book.available_copies > 0 ? 'success' : 'warning'}
                        />
                      </div>
                      <h3 className="font-bold text-biblio-900 text-base leading-snug mt-1 line-clamp-2">
                        {book.title}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-1">
                        {(book.authors || []).map((a) => `${a.first_name} ${a.last_name}`).join(', ') || 'Autor no especificado'}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        ISBN: {book.isbn} • {book.publisher?.name}
                      </p>
                      <p className="text-xs text-slate-600 mt-2 line-clamp-2 flex-1">
                        {book.description || 'Sin descripción bibliográfica registrada.'}
                      </p>
                    </div>
                  </div>
                  <div className="border-t border-slate-100 px-5 py-3 bg-slate-50/70 flex items-center justify-between">
                    <span className="text-xs text-slate-500">Ubicación: {book.physical_location}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedBook(book)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-biblio-700 hover:text-biblio-900"
                    >
                      <Info className="h-3.5 w-3.5" /> Ver ficha
                    </button>
                  </div>
                </Card>
              ))}
            </div>

            <Card>
              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
            </Card>
          </>
        )}
      </main>

      <Modal
        open={Boolean(selectedBook)}
        onClose={() => setSelectedBook(null)}
        title={selectedBook?.title || ''}
        subtitle={selectedBook?.subtitle || undefined}
      >
        {selectedBook && (
          <div className="space-y-4 text-sm text-slate-700">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div>
                <p className="text-slate-500">ISBN</p>
                <p className="font-semibold text-biblio-900">{selectedBook.isbn}</p>
              </div>
              <div>
                <p className="text-slate-500">Categoría</p>
                <p className="font-semibold text-biblio-900">{selectedBook.category?.name}</p>
              </div>
              <div>
                <p className="text-slate-500">Editorial</p>
                <p className="font-semibold text-biblio-900">{selectedBook.publisher?.name}</p>
              </div>
              <div>
                <p className="text-slate-500">Año / Idioma</p>
                <p className="font-semibold text-biblio-900">
                  {selectedBook.publication_year || '-'} • {selectedBook.language}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Páginas</p>
                <p className="font-semibold text-biblio-900">{selectedBook.pages || '-'}</p>
              </div>
              <div>
                <p className="text-slate-500">Disponibilidad general</p>
                <p className="font-semibold text-emerald-700">
                  {selectedBook.available_copies} de {selectedBook.total_copies} ejemplar(es)
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Autor(es)</p>
              <p className="font-medium text-biblio-900">
                {(selectedBook.authors || []).map((a) => `${a.first_name} ${a.last_name}`).join(', ')}
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Descripción</p>
              <p className="leading-relaxed">{selectedBook.description || 'Sin sinopsis disponible.'}</p>
            </div>

            <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedBook(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cerrar
              </button>
              <button
                type="button"
                disabled={reserving}
                onClick={() => handleReserveBook(selectedBook)}
                className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {reserving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarClock className="h-4 w-4" />}
                {profile ? 'Solicitar reserva' : 'Iniciar sesión para reservar'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
