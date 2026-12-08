import React from 'react';

const STYLES: Record<string, string> = {
  DISPONIBLE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ACTIVO: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  DEVUELTO: 'bg-slate-100 text-slate-700 border-slate-200',
  PAGADA: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  COMPLETADA: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PRESTADO: 'bg-blue-50 text-blue-700 border-blue-200',
  RESERVADO: 'bg-sky-50 text-sky-700 border-sky-200',
  DISPONIBLE_RETIRO: 'bg-sky-50 text-sky-700 border-sky-200',
  PENDIENTE: 'bg-amber-50 text-amber-800 border-amber-200',
  PARCIAL: 'bg-amber-50 text-amber-800 border-amber-200',
  MANTENIMIENTO: 'bg-amber-50 text-amber-800 border-amber-200',
  ATRASADO: 'bg-red-50 text-red-700 border-red-200',
  SUSPENDIDO: 'bg-red-50 text-red-700 border-red-200',
  PERDIDO: 'bg-red-50 text-red-700 border-red-200',
  CANCELADA: 'bg-slate-100 text-slate-600 border-slate-200',
  VENCIDA: 'bg-red-50 text-red-700 border-red-200',
  CONDONADA: 'bg-slate-100 text-slate-600 border-slate-200',
};

const LABELS: Record<string, string> = {
  DISPONIBLE: 'Disponible',
  PRESTADO: 'Prestado',
  RESERVADO: 'Reservado',
  MANTENIMIENTO: 'En mantenimiento',
  PERDIDO: 'Perdido',
  ACTIVO: 'Activo',
  SUSPENDIDO: 'Suspendido',
  DEVUELTO: 'Devuelto',
  ATRASADO: 'Atrasado',
  PENDIENTE: 'Pendiente',
  DISPONIBLE_RETIRO: 'Disponible para retiro',
  COMPLETADA: 'Completada',
  CANCELADA: 'Cancelada',
  VENCIDA: 'Vencida',
  PARCIAL: 'Pago parcial',
  PAGADA: 'Pagada',
  CONDONADA: 'Condonada',
};

export function StatusBadge({ status }: { status: string }) {
  const style = STYLES[status] ?? 'bg-slate-100 text-slate-700 border-slate-200';
  const label = LABELS[status] ?? status;
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${style}`}>
      {label}
    </span>
  );
}
