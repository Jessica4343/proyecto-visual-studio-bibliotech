import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  BookCheck,
  BookCopy,
  BookOpen,
  CalendarClock,
  Clock,
  DollarSign,
  Loader2,
  RefreshCw,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { circulationService } from '../../services/circulationService';
import { dashboardAndReportService } from '../../services/dashboardAndReportService';
import type { DashboardMetrics } from '../../types/bibliogest';
import { formatDateDDMMAAAA, formatDateTimeGuayaquil, formatUSD } from '../../utils/formatters';
import { Card, PageHeader, StatCard, StatusBadge } from '../../components/ui/UiPrimitives';

const CHART_COLORS = ['#0f2942', '#0284c7', '#38bdf8', '#0ea5e9', '#163b5c', '#7cc8fb'];

export function DashboardPage() {
  const { showToast } = useToast();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      await circulationService.syncStatuses().catch(() => {});
      const data = await dashboardAndReportService.getDashboardMetrics();
      setMetrics(data);
    } catch (err) {
      showToast('Error al cargar indicadores', 'error', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-biblio-600" />
      </div>
    );
  }

  if (!metrics) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard Bibliotecario"
        description="Indicadores en tiempo real calculados directamente desde PostgreSQL."
        actions={
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" /> Actualizar datos
          </button>
        }
      />

      {/* 9 Indicadores Reales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard label="Libros registrados" value={metrics.totalBooks} icon={<BookOpen className="h-5 w-5" />} tone="navy" />
        <StatCard label="Total de ejemplares" value={metrics.totalCopies} icon={<BookCopy className="h-5 w-5" />} tone="blue" />
        <StatCard label="Ejemplares disponibles" value={metrics.availableCopies} icon={<BookCheck className="h-5 w-5" />} tone="emerald" />
        <StatCard label="Ejemplares prestados" value={metrics.loanedCopies} icon={<ArrowLeftRight className="h-5 w-5" />} tone="blue" />
        <StatCard label="Total de lectores" value={metrics.totalReaders} icon={<Users className="h-5 w-5" />} tone="navy" />
        <StatCard label="Préstamos activos" value={metrics.activeLoans} icon={<Clock className="h-5 w-5" />} tone="blue" />
        <StatCard label="Préstamos vencidos" value={metrics.overdueLoans} icon={<AlertTriangle className="h-5 w-5" />} tone="rose" />
        <StatCard label="Reservas pendientes" value={metrics.pendingReservations} icon={<CalendarClock className="h-5 w-5" />} tone="amber" />
        <StatCard
          label="Multas pendientes"
          value={metrics.pendingFinesCount}
          sublabel={`Saldo: ${formatUSD(metrics.pendingFinesTotalUsd)}`}
          icon={<DollarSign className="h-5 w-5" />}
          tone="rose"
        />
      </div>

      {/* Gráficos Recharts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5 lg:col-span-2">
          <h2 className="text-sm font-bold text-biblio-900 mb-4">Préstamos vs. Devoluciones Mensuales</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.monthlyLoans}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="loans" name="Préstamos" fill="#0f2942" radius={[6, 6, 0, 0]} />
                <Bar dataKey="returns" name="Devoluciones" fill="#0284c7" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-bold text-biblio-900 mb-4">Libros por Categoría</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={metrics.booksByCategory}
                  dataKey="books"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label={({ name, value }) => `${String(name).slice(0, 12)}: ${value}`}
                >
                  {metrics.booksByCategory.map((_, index) => (
                    <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="text-sm font-bold text-biblio-900 mb-4">Libros Más Solicitados</h2>
          {metrics.topRequestedBooks.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">Aún no hay movimientos de préstamos o reservas.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.topRequestedBooks} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                  <YAxis
                    type="category"
                    dataKey="title"
                    width={150}
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => (String(v).length > 22 ? `${String(v).slice(0, 22)}…` : String(v))}
                  />
                  <Tooltip />
                  <Bar dataKey="count" name="Solicitudes" fill="#0284c7" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Alertas de Préstamos Vencidos */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-rose-700 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" /> Alertas de Préstamos Vencidos
            </h2>
            <StatusBadge label={`${metrics.overdueAlerts.length} alerta(s)`} variant="danger" />
          </div>
          {metrics.overdueAlerts.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No hay préstamos vencidos actualmente.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.overdueAlerts.map((loan) => (
                <div key={loan.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-biblio-900">
                      {loan.loan_code} — {loan.reader?.first_name} {loan.reader?.last_name}
                    </p>
                    <p className="text-slate-500">Venció el {formatDateDDMMAAAA(loan.due_date)}</p>
                  </div>
                  <StatusBadge label="Vencido" variant="danger" />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Listados operativos: Últimos préstamos, Próximas devoluciones y Actividad reciente */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5">
          <h2 className="text-sm font-bold text-biblio-900 mb-3">Últimos Préstamos</h2>
          {metrics.recentLoans.length === 0 ? (
            <p className="text-xs text-slate-500">Sin préstamos registrados.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {metrics.recentLoans.map((l) => (
                <div key={l.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-biblio-900 truncate">{l.loan_code}</p>
                    <p className="text-slate-500 truncate">
                      {l.reader?.first_name} {l.reader?.last_name} • {formatDateDDMMAAAA(l.loan_date)}
                    </p>
                  </div>
                  <StatusBadge
                    label={l.status}
                    variant={l.status === 'vencido' ? 'danger' : l.status === 'devuelto' ? 'success' : 'info'}
                  />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-bold text-biblio-900 mb-3">Próximas Devoluciones</h2>
          {metrics.upcomingReturns.length === 0 ? (
            <p className="text-xs text-slate-500">No hay devoluciones pendientes.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {metrics.upcomingReturns.map((l) => (
                <div key={l.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-biblio-900 truncate">{l.loan_code}</p>
                    <p className="text-slate-500 truncate">
                      {l.reader?.first_name} {l.reader?.last_name}
                    </p>
                  </div>
                  <span className="font-semibold text-biblio-700 shrink-0">{formatDateDDMMAAAA(l.due_date)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-bold text-biblio-900 mb-3 flex items-center gap-2">
            <Activity className="h-4 w-4 text-biblio-600" /> Actividad Reciente
          </h2>
          {metrics.recentActivity.length === 0 ? (
            <p className="text-xs text-slate-500">Sin movimientos recientes.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {metrics.recentActivity.map((m) => (
                <div key={m.id} className="py-2">
                  <p className="font-semibold text-slate-800 truncate">
                    {m.copy?.copy_code} • {m.movement_type.toUpperCase()}
                  </p>
                  <p className="text-slate-500 truncate">{m.book?.title}</p>
                  <p className="text-[11px] text-slate-400">{formatDateTimeGuayaquil(m.created_at)}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
