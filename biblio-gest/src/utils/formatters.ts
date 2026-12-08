/**
 * Formateadores estándar para Ecuador: Moneda USD, Fecha DD/MM/AAAA, Zona Horaria America/Guayaquil
 */

export const ECUADOR_TIMEZONE = 'America/Guayaquil';

export function formatUSD(amount: number | string | null | undefined): string {
  const numeric = typeof amount === 'string' ? parseFloat(amount) : amount;
  const safe = typeof numeric === 'number' && !Number.isNaN(numeric) ? numeric : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatDateDDMMAAAA(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '-';
  try {
    const raw =
      typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)
        ? `${dateInput}T12:00:00-05:00`
        : dateInput;
    const d = raw instanceof Date ? raw : new Date(raw);
    if (Number.isNaN(d.getTime())) return '-';
    return new Intl.DateTimeFormat('es-EC', {
      timeZone: ECUADOR_TIMEZONE,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(d);
  } catch {
    return '-';
  }
}

export function formatDateTimeGuayaquil(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '-';
  try {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(d.getTime())) return '-';
    return new Intl.DateTimeFormat('es-EC', {
      timeZone: ECUADOR_TIMEZONE,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d);
  } catch {
    return '-';
  }
}

export function getTodayEcuadorISO(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ECUADOR_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseIsoDate: string, days: number): string {
  const date = new Date(`${baseIsoDate}T12:00:00-05:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export function calculateOverdueDays(dueDateIso: string, referenceIso?: string): number {
  const ref = referenceIso || getTodayEcuadorISO();
  const due = new Date(`${dueDateIso.slice(0, 10)}T00:00:00-05:00`);
  const cur = new Date(`${ref.slice(0, 10)}T00:00:00-05:00`);
  const diffMs = cur.getTime() - due.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrador',
  librarian: 'Bibliotecario',
  reader: 'Lector',
};

export const READER_TYPE_LABELS: Record<string, string> = {
  estudiante: 'Estudiante',
  docente: 'Docente',
  administrativo: 'Administrativo',
  publico_general: 'Público general',
};

export const COPY_STATUS_LABELS: Record<string, string> = {
  disponible: 'Disponible',
  prestado: 'Prestado',
  reservado: 'Reservado',
  en_reparacion: 'En reparación',
  extraviado: 'Extraviado',
  dado_de_baja: 'Dado de baja',
};

export const PHYSICAL_CONDITION_LABELS: Record<string, string> = {
  nuevo: 'Nuevo',
  bueno: 'Bueno',
  regular: 'Regular',
  deteriorado: 'Deteriorado',
};

export const LOAN_STATUS_LABELS: Record<string, string> = {
  activo: 'Activo',
  devuelto: 'Devuelto',
  vencido: 'Vencido',
  cancelado: 'Cancelado',
};

export const RESERVATION_STATUS_LABELS: Record<string, string> = {
  pendiente: 'Pendiente en cola',
  disponible_retiro: 'Disponible para retirar',
  completada: 'Completada',
  cancelada: 'Cancelada',
  expirada: 'Expirada',
};

export const FINE_STATUS_LABELS: Record<string, string> = {
  pendiente: 'Pendiente',
  pagada: 'Pagada',
  anulada: 'Anulada',
};

export const FINE_REASON_LABELS: Record<string, string> = {
  retraso: 'Retraso en devolución',
  dano: 'Daño físico al ejemplar',
  extravio: 'Extravío de ejemplar',
  otro: 'Otro motivo administrativo',
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  efectivo_administrativo: 'Pago administrativo en efectivo (Caja)',
  transferencia_verificada: 'Transferencia bancaria verificada',
  otro_comprobado: 'Otro medio comprobado',
};
