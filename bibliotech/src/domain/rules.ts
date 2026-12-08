import type { CopyStatus, FineStatus, LoanStatus, ReaderStatus } from '@/types/models';

export class DomainRuleError extends Error {
  public readonly code: string;
  public readonly statusCode: number;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.name = 'DomainRuleError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

/**
 * Convierte un monto decimal a centavos enteros exactos para evitar imprecisiones de punto flotante.
 */
export function decimalToCents(value: number | string): number {
  const numeric = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(numeric)) {
    throw new DomainRuleError('INVALID_AMOUNT', 'El monto numérico no es válido.');
  }
  return Math.round(numeric * 100);
}

/**
 * Convierte centavos enteros a número decimal con exactamente 2 decimales.
 */
export function centsToDecimal(cents: number): number {
  return Math.round(cents) / 100;
}

export function formatMoney(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('es-EC', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Sanitiza entradas de texto eliminando caracteres de control y etiquetas HTML peligrosas.
 */
export function sanitizeText(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<[^>]*>?/gm, '')
    .trim();
}

export function slugify(input: string): string {
  return sanitizeText(input)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Calcula la fecha de vencimiento a partir de la fecha de préstamo y duración configurada.
 */
export function calculateDueDate(loanDate: Date, durationDays: number): Date {
  if (!Number.isInteger(durationDays) || durationDays < 1) {
    throw new DomainRuleError('INVALID_DURATION', 'La duración del préstamo debe ser al menos de 1 día.');
  }
  const due = new Date(loanDate.getTime());
  due.setUTCDate(due.getUTCDate() + durationDays);
  return due;
}

/**
 * Calcula los días completos de retraso entre la fecha de vencimiento y la devolución real.
 */
export function calculateDaysOverdue(dueDate: Date, returnDate: Date): number {
  const diffMs = returnDate.getTime() - dueDate.getTime();
  if (diffMs <= 0) return 0;
  return Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

/**
 * Calcula el monto exacto de la multa en centavos enteros (NUMERIC(10,2) compatible).
 */
export function calculateFineAmountCents(daysOverdue: number, dailyRate: number): number {
  if (daysOverdue <= 0) return 0;
  const rateCents = decimalToCents(dailyRate);
  if (rateCents < 0) {
    throw new DomainRuleError('INVALID_FINE_RATE', 'La tarifa diaria de multa no puede ser negativa.');
  }
  return daysOverdue * rateCents;
}

export interface LoanEligibilityInput {
  readerStatus: ReaderStatus;
  copyStatus: CopyStatus;
  activeLoansCount: number;
  maxActiveLoans: number;
}

export function assertLoanEligibility(input: LoanEligibilityInput): void {
  if (input.readerStatus !== 'ACTIVO') {
    throw new DomainRuleError(
      'READER_SUSPENDED',
      'El lector se encuentra suspendido y no puede recibir préstamos.',
      409
    );
  }
  if (input.copyStatus !== 'DISPONIBLE') {
    throw new DomainRuleError(
      'COPY_NOT_AVAILABLE',
      `El ejemplar no está disponible para préstamo (estado actual: ${input.copyStatus}).`,
      409
    );
  }
  if (input.activeLoansCount >= input.maxActiveLoans) {
    throw new DomainRuleError(
      'LOAN_LIMIT_REACHED',
      `El lector alcanzó el límite máximo de ${input.maxActiveLoans} préstamos simultáneos.`,
      409
    );
  }
}

export interface RenewalEligibilityInput {
  loanStatus: LoanStatus;
  dueDate: Date;
  now: Date;
  renewalCount: number;
  maxRenewals: number;
  hasCompetingReservations: boolean;
}

export function assertRenewalEligibility(input: RenewalEligibilityInput): void {
  if (input.loanStatus !== 'ACTIVO') {
    throw new DomainRuleError(
      'LOAN_NOT_ACTIVE',
      'Solo se pueden renovar préstamos activos que no hayan sido devueltos.',
      409
    );
  }
  if (input.now.getTime() > input.dueDate.getTime()) {
    throw new DomainRuleError(
      'LOAN_OVERDUE',
      'No es posible renovar un préstamo vencido; registre la devolución correspondiente.',
      409
    );
  }
  if (input.renewalCount >= input.maxRenewals) {
    throw new DomainRuleError(
      'RENEWAL_LIMIT_REACHED',
      `El préstamo alcanzó el límite máximo de ${input.maxRenewals} renovaciones permitidas.`,
      409
    );
  }
  if (input.hasCompetingReservations) {
    throw new DomainRuleError(
      'PENDING_RESERVATION_CONFLICT',
      'No se puede renovar porque existen reservas pendientes de otros lectores para este título.',
      409
    );
  }
}

export interface ReservationEligibilityInput {
  readerStatus: ReaderStatus;
  hasActiveReservationForBook: boolean;
  hasActiveLoanForBook: boolean;
}

export function assertReservationEligibility(input: ReservationEligibilityInput): void {
  if (input.readerStatus !== 'ACTIVO') {
    throw new DomainRuleError(
      'READER_SUSPENDED',
      'Un lector suspendido no puede crear reservas.',
      409
    );
  }
  if (input.hasActiveReservationForBook) {
    throw new DomainRuleError(
      'DUPLICATE_RESERVATION',
      'Ya existe una reserva activa del lector para este libro.',
      409
    );
  }
  if (input.hasActiveLoanForBook) {
    throw new DomainRuleError(
      'ALREADY_LOANED_TO_READER',
      'El lector ya posee un ejemplar prestado de este mismo título.',
      409
    );
  }
}

export interface PaymentValidationInput {
  fineStatus: FineStatus;
  fineAmount: number;
  paidAmount: number;
  paymentAmount: number;
}

export function validateFinePayment(input: PaymentValidationInput): {
  newPaidAmount: number;
  remainingBalance: number;
  newStatus: FineStatus;
} {
  if (input.fineStatus === 'PAGADA' || input.fineStatus === 'CONDONADA') {
    throw new DomainRuleError('FINE_ALREADY_SETTLED', 'Esta multa ya fue saldada.', 409);
  }

  const totalCents = decimalToCents(input.fineAmount);
  const paidCents = decimalToCents(input.paidAmount);
  const payCents = decimalToCents(input.paymentAmount);
  const balanceCents = totalCents - paidCents;

  if (payCents <= 0) {
    throw new DomainRuleError('INVALID_PAYMENT_AMOUNT', 'El monto del pago debe ser mayor a $0.00.', 400);
  }
  if (payCents > balanceCents) {
    throw new DomainRuleError(
      'PAYMENT_EXCEEDS_BALANCE',
      `El monto supera el saldo pendiente (${formatMoney(centsToDecimal(balanceCents))}).`,
      400
    );
  }

  const nextPaidCents = paidCents + payCents;
  const remainingCents = totalCents - nextPaidCents;
  const newStatus: FineStatus = remainingCents === 0 ? 'PAGADA' : 'PARCIAL';

  return {
    newPaidAmount: centsToDecimal(nextPaidCents),
    remainingBalance: centsToDecimal(remainingCents),
    newStatus,
  };
}
