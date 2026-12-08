'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Copy,
  CheckCircle2,
  BookMarked,
  Users,
  Repeat,
  AlertTriangle,
  Clock,
  CircleDollarSign,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import type { DashboardMetrics } from '@/types/models';
import { LoadingState, ErrorBanner } from '@/components/ui/FeedbackStates';

const PIE_COLORS = ['#2563EB', '#EF4444', '#38BDF8', '#142B4A'];

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadDashboard() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/dashboard');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error cargando indicadores');
      setMetrics(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando dashboard');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) return <LoadingState message="Cargando panel de indicadores BiblioTech..." />;
  if (error || !metrics) return <ErrorBanner message={error ?? 'Sin datos'} onRetry={loadDashboard} />;

  const kpiCards = [
    { label: 'Total de títulos', value: metrics.kpis.totalTitles, icon: BookOpen, accent: 'text-biblio-navy bg-slate-100', href: '/libros' },
    { label: 'Total de ejemplares', value: metrics.kpis.totalCopies, icon: Copy, accent: 'text-biblio-primary bg-blue-50', href: '/ejemplares' },
    { label: 'Ejemplares disponibles', value: metrics.kpis.availableCopies, icon: CheckCircle2, accent: 'text-emerald-700 bg-emerald-50', href: '/ejemplares' },
    { label: 'Ejemplares prestados', value: metrics.kpis.loanedCopies, icon: BookMarked, accent: 'text-sky-700 bg-sky-50', href: '/prestamos' },
    { label: 'Lectores activos', value: metrics.kpis.activeReaders, icon: Users, accent: 'text-indigo-700 bg-indigo-50', href: '/lectores' },
    { label: 'Préstamos actuales', value: metrics.kpis.currentLoans, icon: Repeat, accent: 'text-blue-700 bg-blue-50', href: '/prestamos' },
    { label: 'Devoluciones vencidas', value: metrics.kpis.overdueLoans, icon: AlertTriangle, accent: 'text-red-700 bg-red-50', href: '/prestamos' },
    { label: 'Reservas pendientes', value: metrics.kpis.pendingReservations, icon: Clock, accent: 'text-amber-700 bg-amber-50', href: '/reservas' },
    {
      label: 'Multas pendientes',
      value: `${metrics.kpis.pendingFinesCount} ($${metrics.kpis.pendingFinesAmount.toFixed(2)})`,
      icon: CircleDollarSign,
      accent: 'text-rose-700 bg-rose-50',
      href: '/multas',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-biblio-ink">Dashboard Bibliotecario</h1>
          <p className="text-sm text-biblio-muted">
            Indicadores operativos en tiempo real de inventario, circulación, reservas y recaudo.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/prestamos" className="btn-primary">
            Nuevo préstamo
          </Link>
          <Link href="/reportes" className="btn-secondary">
            Ver reportes
          </Link>
        </div>
      </div>

      {/* 9 Tarjetas KPI */}
      <section aria-label="Indicadores clave" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="card flex items-center justify-between p-5 transition hover:border-biblio-primary/40 hover:shadow-elevated"
            >
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-biblio-muted">{card.label}</p>
                <p className="mt-2 text-2xl font-bold text-biblio-ink">{card.value}</p>
              </div>
              <div className={`rounded-xl p-3 ${card.accent}`}>
                <Icon className="h-6 w-6" />
              </div>
            </Link>
          );
        })}
      </section>

      {/* 5 Gráficos Recharts */}
      <section aria-label="Analítica gráfica" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Préstamos y devoluciones por mes */}
        <div className="card p-5">
          <h2 className="text-base font-semibold text-biblio-ink">Préstamos y Devoluciones por Mes</h2>
          <p className="mb-4 text-xs text-biblio-muted">Actividad mensual de circulación (últimos 6 meses)</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.loansByMonth}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} />
                <Tooltip />
                <Legend />
                <Bar dataKey="prestamos" name="Préstamos" fill="#2563EB" radius={[6, 6, 0, 0]} />
                <Bar dataKey="devoluciones" name="Devoluciones" fill="#38BDF8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Categorías más consultadas */}
        <div className="card p-5">
          <h2 className="text-base font-semibold text-biblio-ink">Categorías Más Consultadas</h2>
          <p className="mb-4 text-xs text-biblio-muted">Demanda acumulada en préstamos y reservas</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.topCategories} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" allowDecimals={false} fontSize={12} />
                <YAxis type="category" dataKey="name" width={135} fontSize={11} />
                <Tooltip />
                <Bar dataKey="count" name="Consultas" fill="#142B4A" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Libros más prestados */}
        <div className="card p-5">
          <h2 className="text-base font-semibold text-biblio-ink">Libros Más Prestados</h2>
          <p className="mb-4 text-xs text-biblio-muted">Ranking de títulos con mayor rotación</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.topBooks}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="title" fontSize={10} interval={0} angle={-15} textAnchor="end" height={55} />
                <YAxis allowDecimals={false} fontSize={12} />
                <Tooltip />
                <Bar dataKey="loans" name="Préstamos" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Evolución de lectores */}
        <div className="card p-5">
          <h2 className="text-base font-semibold text-biblio-ink">Evolución de Lectores Registrados</h2>
          <p className="mb-4 text-xs text-biblio-muted">Crecimiento acumulado de la comunidad lectora</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={metrics.readerGrowth}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="lectores"
                  name="Lectores"
                  stroke="#2563EB"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#142B4A' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 5. Devoluciones a tiempo y atrasadas */}
        <div className="card p-5 lg:col-span-2">
          <h2 className="text-base font-semibold text-biblio-ink">Puntualidad en Devoluciones</h2>
          <p className="mb-4 text-xs text-biblio-muted">Proporción entre devoluciones a tiempo y devoluciones con retraso</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={metrics.returnPunctuality}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label
                >
                  {metrics.returnPunctuality.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
}
