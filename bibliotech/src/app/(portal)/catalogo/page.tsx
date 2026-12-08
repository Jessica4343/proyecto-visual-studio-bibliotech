'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, BookOpen, BookmarkPlus, ChevronLeft, ChevronRight, CheckCircle2 } from 'lucide-react';
import type { Book, Category, SessionUser } from '@/types/models';
import { Modal } from '@/components/ui/Modal';
import { LoadingState, EmptyState, ErrorBanner } from '@/components/ui/FeedbackStates';
import { useToast } from '@/components/ui/ToastProvider';

export default function DigitalCatalogPage() {
  const router = useRouter();
  const { notify } = useToast();

  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [reserving, setReserving] = useState(false);

  useEffect(() => {
    Promise.all([fetch('/api/categories'), fetch('/api/auth/me')])
      .then(async ([cRes, meRes]) => {
        const [cData, meData] = await Promise.all([cRes.json(), meRes.json()]);
        setCategories(cData.items ?? []);
        setUser(meData.user ?? null);
      })
      .catch(() => undefined);
  }, []);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: '12', sortBy: 'title', sortDir: 'asc' });
      if (search.trim()) qs.set('search', search.trim());
      if (categoryId) qs.set('categoryId', categoryId);
      if (availableOnly) qs.set('availableOnly', 'true');

      const res = await fetch(`/api/books?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo cargar el catálogo');
      setBooks(data.items ?? []);
      setTotal(data.total ?? 0);
      setTotalPages(data.totalPages ?? 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryId, availableOnly]);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  async function handleReserve(book: Book) {
    if (!user) {
      router.push('/login');
      return;
    }
    setReserving(true);
    try {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookId: book.id, notes: 'Reserva desde Catálogo Digital' }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'No se pudo realizar la reserva', 'error');
        return;
      }
      const msg =
        data.status === 'DISPONIBLE_RETIRO'
          ? `Ejemplar apartado para retiro hasta ${data.expiresAt?.slice(0, 10)}.`
          : `Agregado a la lista de espera (posición #${data.queuePosition}).`;
      notify(`Reserva ${data.reservationCode} confirmada`, 'success', msg);
      setSelectedBook(null);
      loadBooks();
    } finally {
      setReserving(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Hero buscador */}
      <section className="rounded-2xl bg-gradient-to-r from-biblio-navy via-biblio-navy-light to-biblio-primary p-6 text-white shadow-elevated sm:p-10">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-biblio-sky">
            <BookOpen className="h-3.5 w-3.5" /> Acervo bibliográfico actualizado en tiempo real
          </span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            Explora el Catálogo Digital BiblioTech
          </h1>
          <p className="mt-2 text-sm text-slate-200 sm:text-base">
            Busca por título, autor o ISBN, consulta la disponibilidad de ejemplares y realiza reservas en línea.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar por título, autor, editorial o ISBN..."
              aria-label="Buscar en catálogo digital"
              className="w-full rounded-xl border-0 bg-white py-2.5 pl-10 pr-4 text-sm text-biblio-ink shadow-sm focus:ring-2 focus:ring-biblio-sky"
            />
          </div>
          <div className="md:col-span-4">
            <select
              aria-label="Filtrar categoría en catálogo"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border-0 bg-white px-3.5 py-2.5 text-sm text-biblio-ink shadow-sm focus:ring-2 focus:ring-biblio-sky"
            >
              <option value="">Todas las categorías</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 md:col-span-2">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => {
                setAvailableOnly(e.target.checked);
                setPage(1);
              }}
              className="rounded border-white/40"
            />
            Solo disponibles
          </label>
        </div>
      </section>

      {error && <ErrorBanner message={error} onRetry={loadBooks} />}

      {loading ? (
        <LoadingState message="Consultando títulos disponibles..." />
      ) : books.length === 0 ? (
        <EmptyState
          title="No encontramos resultados"
          description="Prueba con otro término de búsqueda o cambia la categoría seleccionada."
        />
      ) : (
        <>
          <div className="flex items-center justify-between text-xs text-biblio-muted">
            <span>Mostrando {books.length} de {total} títulos</span>
            <span>Página {page} de {totalPages}</span>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {books.map((book) => {
              const isAvailable = (book.availableCopies ?? 0) > 0;
              return (
                <article
                  key={book.id}
                  className="card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-elevated"
                >
                  <div className="relative flex h-44 items-end bg-gradient-to-br from-biblio-navy via-biblio-navy-light to-biblio-primary p-4 text-white">
                    {book.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={book.coverUrl}
                        alt={`Portada de ${book.title}`}
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    ) : (
                      <div className="relative z-10">
                        <span className="rounded bg-white/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-biblio-sky">
                          {book.categoryName}
                        </span>
                        <h2 className="mt-2 line-clamp-2 text-base font-bold leading-snug">{book.title}</h2>
                        <p className="mt-1 text-xs text-slate-200">{book.publicationYear}</p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h3 className="line-clamp-1 text-sm font-bold text-biblio-ink">{book.title}</h3>
                      <p className="mt-0.5 line-clamp-1 text-xs font-medium text-biblio-primary">
                        {(book.authorNames ?? []).join(', ')}
                      </p>
                      <p className="mt-2 line-clamp-2 text-xs text-biblio-muted">{book.description}</p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-biblio-border pt-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isAvailable ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {isAvailable ? `${book.availableCopies} disp.` : 'En préstamo (cola)'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedBook(book)}
                        className="text-xs font-semibold text-biblio-primary hover:underline"
                      >
                        Ver detalle
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-secondary"
            >
              <ChevronLeft className="h-4 w-4" /> Anterior
            </button>
            <span className="text-sm font-medium text-biblio-ink">
              Página {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn-secondary"
            >
              Siguiente <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </>
      )}

      {/* Modal detalle y reserva */}
      <Modal
        open={Boolean(selectedBook)}
        title={selectedBook?.title ?? ''}
        description={`${(selectedBook?.authorNames ?? []).join(', ')} · ${selectedBook?.categoryName ?? ''}`}
        onClose={() => setSelectedBook(null)}
      >
        {selectedBook && (
          <div className="space-y-4 text-sm">
            <p className="leading-relaxed text-biblio-ink">{selectedBook.description}</p>
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-biblio-bg p-3.5 text-xs">
              <div>
                <span className="text-biblio-muted">ISBN:</span>{' '}
                <span className="font-mono font-semibold text-biblio-ink">{selectedBook.isbn}</span>
              </div>
              <div>
                <span className="text-biblio-muted">Editorial:</span>{' '}
                <span className="font-semibold text-biblio-ink">{selectedBook.publisher}</span>
              </div>
              <div>
                <span className="text-biblio-muted">Año / Idioma:</span>{' '}
                <span className="font-semibold text-biblio-ink">
                  {selectedBook.publicationYear} · {selectedBook.language}
                </span>
              </div>
              <div>
                <span className="text-biblio-muted">Ejemplares disponibles:</span>{' '}
                <span className="font-semibold text-emerald-700">
                  {selectedBook.availableCopies ?? 0} de {selectedBook.totalCopies ?? 0}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-biblio-border pt-4">
              <button type="button" onClick={() => setSelectedBook(null)} className="btn-secondary">
                Cerrar
              </button>
              <button
                type="button"
                disabled={reserving}
                onClick={() => handleReserve(selectedBook)}
                className="btn-primary"
              >
                <BookmarkPlus className="h-4 w-4" />
                {!user
                  ? 'Iniciar sesión para reservar'
                  : reserving
                    ? 'Procesando reserva...'
                    : 'Reservar este libro'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
