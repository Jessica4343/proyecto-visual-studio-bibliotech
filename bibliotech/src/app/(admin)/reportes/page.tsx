'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { FileDown, FileSpreadsheet, Filter } from 'lucide-react';
import { LoadingState, EmptyState, ErrorBanner } from '@/components/ui/FeedbackStates';
import { exportRowsToExcel, exportRowsToPDF } from '@/lib/export/exporters';
import { useToast } from '@/components/ui/ToastProvider';

const REPORT_TYPES = [
  { id: 'inventory', label: 'Inventario de Ejemplares' },
  { id: 'loans', label: 'Préstamos' },
  { id: 'returns', label: 'Devoluciones' },
  { id: 'readers', label: 'Lectores' },
  { id: 'fines', label: 'Multas' },
  { id: 'reservations', label: 'Reservas' },
] as const;

type ReportType = (typeof REPORT_TYPES)[number]['id'];

export default function ReportsAdminPage() {
  const { notify } = useToast();
  const [reportType, setReportType] = useState<ReportType>('inventory');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [rows, setRows] = useState<Array<Record<string, string | number>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ type: reportType });
      if (fromDate) qs.set('from', fromDate);
      if (toDate) qs.set('to', toDate);
      const res = await fetch(`/api/reports?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error cargando reporte');
      setRows(data.rows ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [reportType, fromDate, toDate]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const currentLabel = REPORT_TYPES.find((r) => r.id === reportType)?.label ?? 'Reporte';
  const headers = rows.length > 0 ? Object.keys(rows[0]!) : [];

  function handleExportPDF() {
    const rangeText = fromDate || toDate ? `Rango: ${fromDate || 'Inicio'} a ${toDate || 'Hoy'}` : 'Rango: Histórico completo';
    exportRowsToPDF(`Reporte de ${currentLabel}`, rangeText, rows, `bibliotech-${reportType}`);
    notify('Archivo PDF generado', 'success');
  }

  function handleExportExcel() {
    exportRowsToExcel(currentLabel, rows, `bibliotech-${reportType}`);
    notify('Archivo Excel (.xlsx) generado', 'success');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-biblio-ink">Centro de Reportes</h1>
          <p className="text-sm text-biblio-muted">
            Consultas dinámicas con filtros de fecha y exportación profesional a PDF y Excel.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={handleExportPDF} className="btn-secondary">
            <FileDown className="h-4 w-4 text-red-600" /> Exportar PDF
          </button>
          <button type="button" onClick={handleExportExcel} className="btn-primary">
            <FileSpreadsheet className="h-4 w-4" /> Exportar Excel
          </button>
        </div>
      </div>

      {/* Selector de tipo y fechas */}
      <div className="card space-y-4 p-4">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Tipo de reporte">
          {REPORT_TYPES.map((rt) => (
            <button
              key={rt.id}
              type="button"
              role="tab"
              aria-selected={reportType === rt.id}
              onClick={() => setReportType(rt.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                reportType === rt.id
                  ? 'bg-biblio-navy text-white shadow-xs'
                  : 'bg-slate-100 text-biblio-ink hover:bg-slate-200'
              }`}
            >
              {rt.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-biblio-border pt-4 sm:grid-cols-4">
          <div>
            <label htmlFor="rep-from" className="mb-1 block text-xs font-medium text-biblio-muted">Desde</label>
            <input id="rep-from" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="input-field" />
          </div>
          <div>
            <label htmlFor="rep-to" className="mb-1 block text-xs font-medium text-biblio-muted">Hasta</label>
            <input id="rep-to" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="input-field" />
          </div>
          <div className="flex items-end gap-2 sm:col-span-2">
            <button type="button" onClick={loadReport} className="btn-secondary">
              <Filter className="h-4 w-4" /> Aplicar filtro
            </button>
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                }}
                className="text-xs font-medium text-biblio-primary hover:underline"
              >
                Limpiar fechas
              </button>
            )}
          </div>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadReport} />}
      {loading ? (
        <LoadingState message={`Generando reporte de ${currentLabel}...`} />
      ) : rows.length === 0 ? (
        <EmptyState title="Sin datos para este reporte" description="No existen registros dentro del rango de fechas especificado." />
      ) : (
        <div className="card overflow-x-auto">
          <div className="border-b border-biblio-border bg-slate-50 px-4 py-2.5 text-xs font-semibold text-biblio-navy">
            {currentLabel} — {rows.length} registro(s)
          </div>
          <table className="min-w-full divide-y divide-biblio-border text-xs">
            <thead className="bg-slate-50 text-left font-semibold uppercase tracking-wide text-biblio-muted">
              <tr>
                {headers.map((h) => (
                  <th key={h} className="px-4 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-biblio-border bg-white">
              {rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  {headers.map((h) => (
                    <td key={h} className="px-4 py-2.5 text-biblio-ink">
                      {String(row[h] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
