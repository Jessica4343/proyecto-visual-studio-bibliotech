import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Download, FileText, Loader2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { catalogService } from '../../services/catalogService';
import { dashboardAndReportService } from '../../services/dashboardAndReportService';
import { readerService } from '../../services/readerService';
import type { Book, Category, Reader } from '../../types/bibliogest';
import { exportReportToPDF, exportToSpreadsheet } from '../../utils/exportUtils';
import {
  FINE_STATUS_LABELS,
  LOAN_STATUS_LABELS,
  READER_TYPE_LABELS,
  formatDateDDMMAAAA,
  formatDateTimeGuayaquil,
  formatUSD,
} from '../../utils/formatters';
import { Card, PageHeader } from '../../components/ui/UiPrimitives';

type ReportKind =
  | 'books_all'
  | 'books_available'
  | 'books_loaned'
  | 'loans_period'
  | 'returns_period'
  | 'loans_overdue'
  | 'readers_all'
  | 'readers_active'
  | 'top_books'
  | 'top_categories'
  | 'fines_pending'
  | 'fines_paid'
  | 'movements';

const REPORT_TITLES: Record<ReportKind, string> = {
  books_all: 'Libros registrados',
  books_available: 'Libros con ejemplares disponibles',
  books_loaned: 'Libros con ejemplares prestados',
  loans_period: 'Préstamos por período',
  returns_period: 'Devoluciones por período',
  loans_overdue: 'Préstamos vencidos',
  readers_all: 'Lectores registrados',
  readers_active: 'Lectores activos',
  top_books: 'Libros más prestados',
  top_categories: 'Categorías más consultadas',
  fines_pending: 'Multas pendientes',
  fines_paid: 'Multas pagadas',
  movements: 'Historial de movimientos de inventario',
};

export function ReportsPage() {
  const { librarySettings } = useAuth();
  const { showToast } = useToast();

  const [reportType, setReportType] = useState<ReportKind>('loans_period');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [readerId, setReaderId] = useState('');
  const [bookId, setBookId] = useState('');
  const [categoryId, setCategoryId] = useState('');

  const [booksCatalog, setBooksCatalog] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [readers, setReaders] = useState<Reader[]>([]);

  const [rawData, setRawData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      catalogService.listBooks(),
      catalogService.listCategories(),
      readerService.listReaders(),
    ])
      .then(([b, c, r]) => {
        setBooksCatalog(b);
        setCategories(c);
        setReaders(r);
      })
      .catch(() => {});
  }, []);

  const loadReports = async () => {
    setLoading(true);
    try {
      const data = await dashboardAndReportService.getOperationalReports({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        readerId: readerId || undefined,
        bookId: bookId || undefined,
        categoryId: categoryId || undefined,
      });
      setRawData(data);
    } catch (err) {
      showToast('Error al generar reportes', 'error', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, [startDate, endDate, readerId, bookId, categoryId]);

  const { columns, rows, chartData } = useMemo((): {
    columns: Array<{ header: string; key: string }>;
    rows: Array<Record<string, unknown>>;
    chartData: Array<{ name: string; value: number }>;
  } => {
    if (!rawData) return { columns: [], rows: [], chartData: [] };

    const books: any[] = rawData.books || [];
    const loans: any[] = rawData.loans || [];
    const returns: any[] = rawData.returns || [];
    const readersList: any[] = rawData.readers || [];
    const fines: any[] = rawData.fines || [];
    const movements: any[] = rawData.movements || [];

    if (reportType === 'books_all' || reportType === 'books_available' || reportType === 'books_loaned') {
      const subset =
        reportType === 'books_available'
          ? books.filter((b) => b.available_copies > 0)
          : reportType === 'books_loaned'
          ? books.filter((b) => b.loaned_copies > 0)
          : books;

      return {
        columns: [
          { header: 'ISBN', key: 'isbn' },
          { header: 'Título', key: 'title' },
          { header: 'Categoría', key: 'category' },
          { header: 'Total Ej.', key: 'total' },
          { header: 'Disponibles', key: 'available' },
          { header: 'Prestados', key: 'loaned' },
        ],
        rows: subset.map((b) => ({
          isbn: b.isbn,
          title: b.title,
          category: b.category?.name || '-',
          total: b.total_copies,
          available: b.available_copies,
          loaned: b.loaned_copies,
        })),
        chartData: subset.slice(0, 8).map((b) => ({ name: b.title.slice(0, 18), value: b.total_copies })),
      };
    }

    if (reportType === 'loans_period' || reportType === 'loans_overdue') {
      const subset = reportType === 'loans_overdue' ? loans.filter((l) => l.status === 'vencido') : loans;
      return {
        columns: [
          { header: 'Código', key: 'code' },
          { header: 'Lector', key: 'reader' },
          { header: 'Fecha Préstamo', key: 'loanDate' },
          { header: 'Fecha Límite', key: 'dueDate' },
          { header: 'Ejemplares', key: 'itemsCount' },
          { header: 'Estado', key: 'status' },
        ],
        rows: subset.map((l) => ({
          code: l.loan_code,
          reader: `${l.reader?.first_name || ''} ${l.reader?.last_name || ''}`,
          loanDate: formatDateDDMMAAAA(l.loan_date),
          dueDate: formatDateDDMMAAAA(l.due_date),
          itemsCount: (l.items || []).length,
          status: LOAN_STATUS_LABELS[l.status] || l.status,
        })),
        chartData: Object.entries(
          subset.reduce((acc: Record<string, number>, l) => {
            const label = LOAN_STATUS_LABELS[l.status] || l.status;
            acc[label] = (acc[label] || 0) + 1;
            return acc;
          }, {})
        ).map(([name, value]) => ({ name, value })),
      };
    }

    if (reportType === 'returns_period') {
      return {
        columns: [
          { header: 'Comprobante', key: 'receipt' },
          { header: 'Préstamo', key: 'loanCode' },
          { header: 'Lector', key: 'reader' },
          { header: 'Libro', key: 'book' },
          { header: 'Fecha Devolución', key: 'date' },
          { header: 'Retraso (d)', key: 'days' },
          { header: 'Multa USD', key: 'fine' },
        ],
        rows: returns.map((r) => ({
          receipt: r.receipt_code,
          loanCode: r.loan?.loan_code || '-',
          reader: `${r.reader?.first_name || ''} ${r.reader?.last_name || ''}`,
          book: r.copy?.book?.title || '-',
          date: formatDateTimeGuayaquil(r.return_date),
          days: r.days_overdue,
          fine: formatUSD(r.fine_amount),
        })),
        chartData: returns.slice(0, 8).map((r) => ({ name: r.receipt_code, value: r.days_overdue })),
      };
    }

    if (reportType === 'readers_all' || reportType === 'readers_active') {
      const subset = reportType === 'readers_active' ? readersList.filter((r) => r.is_active) : readersList;
      return {
        columns: [
          { header: 'Identificación', key: 'id' },
          { header: 'Nombre Completo', key: 'name' },
          { header: 'Tipo', key: 'type' },
          { header: 'Correo', key: 'email' },
          { header: 'Registro', key: 'reg' },
          { header: 'Estado', key: 'active' },
        ],
        rows: subset.map((r) => ({
          id: r.identification,
          name: `${r.first_name} ${r.last_name}`,
          type: READER_TYPE_LABELS[r.reader_type] || r.reader_type,
          email: r.email,
          reg: formatDateDDMMAAAA(r.registered_at),
          active: r.is_active ? 'Activo' : 'Inactivo',
        })),
        chartData: Object.entries(
          subset.reduce((acc: Record<string, number>, r) => {
            const label = READER_TYPE_LABELS[r.reader_type] || r.reader_type;
            acc[label] = (acc[label] || 0) + 1;
            return acc;
          }, {})
        ).map(([name, value]) => ({ name, value })),
      };
    }

    if (reportType === 'top_books') {
      const counts = new Map<string, { title: string; count: number }>();
      for (const l of loans) {
        for (const item of l.items || []) {
          const cur = counts.get(item.book_id) || { title: item.book?.title || 'Libro', count: 0 };
          cur.count += 1;
          counts.set(item.book_id, cur);
        }
      }
      const sorted = Array.from(counts.values()).sort((a, b) => b.count - a.count);
      return {
        columns: [
          { header: 'Título del Libro', key: 'title' },
          { header: 'Total Préstamos', key: 'count' },
        ],
        rows: sorted,
        chartData: sorted.slice(0, 8).map((s) => ({ name: s.title.slice(0, 18), value: s.count })),
      };
    }

    if (reportType === 'top_categories') {
      const catNames = new Map(categories.map((c) => [c.id, c.name]));
      const counts = new Map<string, number>();
      for (const l of loans) {
        for (const item of l.items || []) {
          const cname = catNames.get(item.book?.category_id) || 'Sin categoría';
          counts.set(cname, (counts.get(cname) || 0) + 1);
        }
      }
      const sorted = Array.from(counts.entries())
        .map(([category, count]) => ({ category, count }))
        .sort((a, b) => b.count - a.count);
      return {
        columns: [
          { header: 'Categoría', key: 'category' },
          { header: 'Consultas / Préstamos', key: 'count' },
        ],
        rows: sorted,
        chartData: sorted.map((s) => ({ name: s.category, value: s.count })),
      };
    }

    if (reportType === 'fines_pending' || reportType === 'fines_paid') {
      const targetStatus = reportType === 'fines_pending' ? 'pendiente' : 'pagada';
      const subset = fines.filter((f) => f.status === targetStatus);
      return {
        columns: [
          { header: 'Fecha', key: 'date' },
          { header: 'Lector', key: 'reader' },
          { header: 'Descripción', key: 'desc' },
          { header: 'Importe USD', key: 'amount' },
          { header: 'Pagado USD', key: 'paid' },
          { header: 'Estado', key: 'status' },
        ],
        rows: subset.map((f) => ({
          date: formatDateDDMMAAAA(f.fine_date),
          reader: `${f.reader?.first_name || ''} ${f.reader?.last_name || ''}`,
          desc: f.description,
          amount: formatUSD(f.amount),
          paid: formatUSD(f.paid_amount),
          status: FINE_STATUS_LABELS[f.status] || f.status,
        })),
        chartData: subset.slice(0, 8).map((f) => ({ name: f.reader?.last_name || 'Lector', value: Number(f.amount) })),
      };
    }

    return {
      columns: [
        { header: 'Fecha y Hora', key: 'date' },
        { header: 'Ejemplar', key: 'copy' },
        { header: 'Libro', key: 'book' },
        { header: 'Movimiento', key: 'type' },
        { header: 'Cambio Estado', key: 'change' },
        { header: 'Notas', key: 'notes' },
      ],
      rows: movements.map((m) => ({
        date: formatDateTimeGuayaquil(m.created_at),
        copy: m.copy?.copy_code || '-',
        book: m.book?.title || '-',
        type: m.movement_type,
        change: `${m.previous_status || '-'} → ${m.new_status}`,
        notes: m.notes || '-',
      })),
      chartData: Object.entries(
        movements.reduce((acc: Record<string, number>, m) => {
          acc[m.movement_type] = (acc[m.movement_type] || 0) + 1;
          return acc;
        }, {})
      ).map(([name, value]) => ({ name, value })),
    };
  }, [rawData, reportType, categories]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reportes y Estadísticas"
        description="Informes operativos reales de PostgreSQL con filtros dinámicos y exportación a PDF, Excel y CSV."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={() =>
                exportReportToPDF(
                  REPORT_TITLES[reportType],
                  `Registros: ${rows.length}`,
                  columns,
                  rows,
                  `BiblioGest_${reportType}`,
                  librarySettings?.library_name
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-3.5 py-2 text-xs font-semibold disabled:opacity-40"
            >
              <FileText className="h-4 w-4" /> Exportar PDF
            </button>
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={() => exportToSpreadsheet(rows, columns, `BiblioGest_${reportType}`, 'xlsx')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-semibold disabled:opacity-40"
            >
              <Download className="h-4 w-4" /> Excel (.xlsx)
            </button>
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={() => exportToSpreadsheet(rows, columns, `BiblioGest_${reportType}`, 'csv')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3.5 py-2 text-xs font-semibold disabled:opacity-40"
            >
              <Download className="h-4 w-4" /> CSV
            </button>
          </div>
        }
      />

      {/* Filtros de Reportes */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
          <div className="lg:col-span-2">
            <label className="block font-semibold text-slate-600 mb-1">Tipo de reporte</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value as ReportKind)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white font-medium"
            >
              {Object.entries(REPORT_TITLES).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Desde</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Hasta</label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Categoría</label>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
              <option value="">Todas</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Lector / Libro</label>
            <select value={readerId} onChange={(e) => setReaderId(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
              <option value="">Todos los lectores</option>
              {readers.map((r) => <option key={r.id} value={r.id}>{r.first_name} {r.last_name}</option>)}
            </select>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
          <div className="w-full sm:w-64">
            <select value={bookId} onChange={(e) => setBookId(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs bg-white">
              <option value="">Todos los libros</option>
              {booksCatalog.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
            </select>
          </div>
          <button
            type="button"
            onClick={() => {
              setStartDate('');
              setEndDate('');
              setReaderId('');
              setBookId('');
              setCategoryId('');
            }}
            className="text-xs font-semibold text-biblio-600 hover:underline"
          >
            Limpiar filtros
          </button>
        </div>
      </Card>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-biblio-600" /></div>
      ) : (
        <>
          {chartData.length > 0 && (
            <Card className="p-5">
              <h2 className="text-sm font-bold text-biblio-900 mb-4 flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-biblio-600" /> Visualización: {REPORT_TITLES[reportType]}
              </h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="value" name="Cantidad" fill="#0284c7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          <Card className="overflow-hidden">
            <div className="px-5 py-3.5 border-b bg-slate-50 flex items-center justify-between">
              <h2 className="text-sm font-bold text-biblio-900">{REPORT_TITLES[reportType]}</h2>
              <span className="text-xs font-semibold text-slate-500">{rows.length} registro(s)</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b uppercase text-slate-500">
                  <tr>
                    {columns.map((c) => <th key={c.key} className="px-4 py-3">{c.header}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={columns.length || 1} className="px-4 py-8 text-center text-slate-500">
                        No hay datos para los filtros aplicados.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        {columns.map((c) => <td key={c.key} className="px-4 py-2.5">{String(r[c.key] ?? '-')}</td>)}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
