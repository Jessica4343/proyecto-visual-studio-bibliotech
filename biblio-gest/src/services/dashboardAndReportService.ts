import { requireSupabase } from '../lib/supabase';
import type { DashboardMetrics, InventoryMovement, Loan } from '../types/bibliogest';

export interface ReportFilter {
  startDate?: string;
  endDate?: string;
  readerId?: string;
  bookId?: string;
  categoryId?: string;
}

export const dashboardAndReportService = {
  async getDashboardMetrics(): Promise<DashboardMetrics> {
    const sb = requireSupabase();

    const [
      booksRes,
      copiesRes,
      readersRes,
      loansRes,
      returnsRes,
      reservationsRes,
      finesRes,
      categoriesRes,
      movementsRes,
    ] = await Promise.all([
      sb.from('books').select('id, title, category_id, is_active'),
      sb.from('book_copies').select('id, book_id, status'),
      sb.from('readers').select('id, is_active'),
      sb
        .from('loans')
        .select('*, reader:readers(id, first_name, last_name, identification), items:loan_items(id, book_id, status, book:books(id, title))')
        .order('loan_date', { ascending: false }),
      sb.from('returns').select('id, return_date, fine_amount'),
      sb.from('reservations').select('id, status, book_id'),
      sb.from('fines').select('id, amount, paid_amount, status'),
      sb.from('categories').select('id, name'),
      sb
        .from('inventory_movements')
        .select('*, copy:book_copies(id, copy_code), book:books(id, title, isbn), performer:profiles(id, full_name)')
        .order('created_at', { ascending: false })
        .limit(8),
    ]);

    if (booksRes.error) throw new Error(booksRes.error.message);
    if (copiesRes.error) throw new Error(copiesRes.error.message);
    if (readersRes.error) throw new Error(readersRes.error.message);
    if (loansRes.error) throw new Error(loansRes.error.message);
    if (returnsRes.error) throw new Error(returnsRes.error.message);
    if (reservationsRes.error) throw new Error(reservationsRes.error.message);
    if (finesRes.error) throw new Error(finesRes.error.message);
    if (categoriesRes.error) throw new Error(categoriesRes.error.message);
    if (movementsRes.error) throw new Error(movementsRes.error.message);

    const books = booksRes.data || [];
    const copies = copiesRes.data || [];
    const readers = readersRes.data || [];
    const loans = (loansRes.data || []) as Loan[];
    const returns = returnsRes.data || [];
    const reservations = reservationsRes.data || [];
    const fines = finesRes.data || [];
    const categories = categoriesRes.data || [];

    const activeLoans = loans.filter((l) => l.status === 'activo');
    const overdueLoans = loans.filter((l) => l.status === 'vencido');
    const pendingReservations = reservations.filter(
      (r) => r.status === 'pendiente' || r.status === 'disponible_retiro'
    );
    const pendingFines = fines.filter((f) => f.status === 'pendiente');

    // Préstamos y devoluciones agrupados por mes (últimos 6 meses reales)
    const monthBuckets = new Map<string, { loans: number; returns: number }>();
    const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthBuckets.set(key, { loans: 0, returns: 0 });
    }

    for (const loan of loans) {
      const key = (loan.loan_date || '').slice(0, 7);
      const bucket = monthBuckets.get(key);
      if (bucket) bucket.loans += 1;
    }
    for (const ret of returns) {
      const key = (ret.return_date || '').slice(0, 7);
      const bucket = monthBuckets.get(key);
      if (bucket) bucket.returns += 1;
    }

    const monthlyLoans = Array.from(monthBuckets.entries()).map(([key, counts]) => {
      const [y, m] = key.split('-').map(Number);
      return {
        month: `${monthNames[(m || 1) - 1]} ${String(y).slice(-2)}`,
        loans: counts.loans,
        returns: counts.returns,
      };
    });

    // Libros por categoría
    const catCopiesMap = new Map<string, { books: number; copies: number }>();
    const bookCatMap = new Map(books.map((b) => [b.id, b.category_id]));
    for (const cat of categories) {
      catCopiesMap.set(cat.name, { books: 0, copies: 0 });
    }
    const catIdToName = new Map(categories.map((c) => [c.id, c.name]));
    for (const book of books) {
      const cname = catIdToName.get(book.category_id);
      if (!cname) continue;
      const entry = catCopiesMap.get(cname) || { books: 0, copies: 0 };
      entry.books += 1;
      catCopiesMap.set(cname, entry);
    }
    for (const copy of copies) {
      const catId = bookCatMap.get(copy.book_id);
      const cname = catId ? catIdToName.get(catId) : undefined;
      if (!cname) continue;
      const entry = catCopiesMap.get(cname) || { books: 0, copies: 0 };
      entry.copies += 1;
      catCopiesMap.set(cname, entry);
    }
    const booksByCategory = Array.from(catCopiesMap.entries()).map(([name, val]) => ({
      name,
      books: val.books,
      copies: val.copies,
    }));

    // Libros más solicitados (préstamos + reservas reales)
    const requestCount = new Map<string, number>();
    const bookTitleMap = new Map(books.map((b) => [b.id, b.title]));
    for (const loan of loans) {
      for (const item of loan.items || []) {
        requestCount.set(item.book_id, (requestCount.get(item.book_id) || 0) + 1);
      }
    }
    for (const res of reservations) {
      requestCount.set(res.book_id, (requestCount.get(res.book_id) || 0) + 1);
    }
    const topRequestedBooks = Array.from(requestCount.entries())
      .map(([bookId, count]) => ({
        title: bookTitleMap.get(bookId) || 'Libro',
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    // Próximas devoluciones (préstamos activos ordenados por due_date ascendente)
    const upcomingReturns = [...activeLoans]
      .sort((a, b) => a.due_date.localeCompare(b.due_date))
      .slice(0, 5);

    return {
      totalBooks: books.length,
      totalCopies: copies.length,
      availableCopies: copies.filter((c) => c.status === 'disponible').length,
      loanedCopies: copies.filter((c) => c.status === 'prestado').length,
      totalReaders: readers.length,
      activeLoans: activeLoans.length,
      overdueLoans: overdueLoans.length,
      pendingReservations: pendingReservations.length,
      pendingFinesCount: pendingFines.length,
      pendingFinesTotalUsd: pendingFines.reduce(
        (sum, f) => sum + Math.max(0, Number(f.amount) - Number(f.paid_amount)),
        0
      ),
      monthlyLoans,
      booksByCategory,
      topRequestedBooks,
      recentLoans: loans.slice(0, 5),
      upcomingReturns,
      overdueAlerts: overdueLoans.slice(0, 6),
      recentActivity: (movementsRes.data || []) as InventoryMovement[],
    };
  },

  async getOperationalReports(filters: ReportFilter) {
    const sb = requireSupabase();

    const [booksRes, loansRes, returnsRes, readersRes, finesRes, movementsRes] = await Promise.all([
      sb
        .from('books_with_availability')
        .select('*, category:categories(id, name), publisher:publishers(id, name)')
        .order('title', { ascending: true }),
      sb
        .from('loans')
        .select('*, reader:readers(id, first_name, last_name, identification), items:loan_items(id, book_id, status, book:books(id, title, category_id))')
        .order('loan_date', { ascending: false }),
      sb
        .from('returns')
        .select('*, loan:loans(id, loan_code), reader:readers(id, first_name, last_name, identification), copy:book_copies(id, copy_code, book_id, book:books(id, title, category_id))')
        .order('return_date', { ascending: false }),
      sb.from('readers').select('*').order('last_name', { ascending: true }),
      sb
        .from('fines')
        .select('*, reader:readers(id, first_name, last_name, identification), loan:loans(id, loan_code)')
        .order('fine_date', { ascending: false }),
      sb
        .from('inventory_movements')
        .select('*, copy:book_copies(id, copy_code), book:books(id, title, category_id), performer:profiles(id, full_name)')
        .order('created_at', { ascending: false })
        .limit(300),
    ]);

    if (booksRes.error) throw new Error(booksRes.error.message);
    if (loansRes.error) throw new Error(loansRes.error.message);
    if (returnsRes.error) throw new Error(returnsRes.error.message);
    if (readersRes.error) throw new Error(readersRes.error.message);
    if (finesRes.error) throw new Error(finesRes.error.message);
    if (movementsRes.error) throw new Error(movementsRes.error.message);

    const inDateRange = (iso?: string | null) => {
      if (!iso) return true;
      const d = iso.slice(0, 10);
      if (filters.startDate && d < filters.startDate) return false;
      if (filters.endDate && d > filters.endDate) return false;
      return true;
    };

    const books = (booksRes.data || []).filter((b) => {
      if (filters.bookId && b.id !== filters.bookId) return false;
      if (filters.categoryId && b.category_id !== filters.categoryId) return false;
      return true;
    });

    const loans = (loansRes.data || []).filter((l) => {
      if (!inDateRange(l.loan_date)) return false;
      if (filters.readerId && l.reader_id !== filters.readerId) return false;
      if (filters.bookId && !(l.items || []).some((i: { book_id: string }) => i.book_id === filters.bookId)) return false;
      if (
        filters.categoryId &&
        !(l.items || []).some((i: { book?: { category_id?: string } }) => i.book?.category_id === filters.categoryId)
      ) {
        return false;
      }
      return true;
    });

    const returns = (returnsRes.data || []).filter((r) => {
      if (!inDateRange(r.return_date)) return false;
      if (filters.readerId && r.reader_id !== filters.readerId) return false;
      if (filters.bookId && r.copy?.book_id !== filters.bookId) return false;
      if (filters.categoryId && r.copy?.book?.category_id !== filters.categoryId) return false;
      return true;
    });

    const fines = (finesRes.data || []).filter((f) => {
      if (!inDateRange(f.fine_date)) return false;
      if (filters.readerId && f.reader_id !== filters.readerId) return false;
      return true;
    });

    const movements = (movementsRes.data || []).filter((m) => {
      if (!inDateRange(m.created_at)) return false;
      if (filters.bookId && m.book_id !== filters.bookId) return false;
      if (filters.categoryId && m.book?.category_id !== filters.categoryId) return false;
      return true;
    });

    return {
      books,
      loans,
      returns,
      readers: readersRes.data || [],
      fines,
      movements,
    };
  },
};
