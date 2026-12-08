export type RoleCode = 'ADMINISTRADOR' | 'BIBLIOTECARIO' | 'LECTOR';

export type PermissionCode =
  | 'catalog:read'
  | 'catalog:write'
  | 'readers:read'
  | 'readers:write'
  | 'loans:manage'
  | 'reservations:manage'
  | 'reservations:self'
  | 'fines:read'
  | 'fines:collect'
  | 'reports:view'
  | 'audit:view'
  | 'settings:manage';

export type CopyStatus =
  | 'DISPONIBLE'
  | 'PRESTADO'
  | 'RESERVADO'
  | 'MANTENIMIENTO'
  | 'PERDIDO';

export type ReaderStatus = 'ACTIVO' | 'SUSPENDIDO';
export type LoanStatus = 'ACTIVO' | 'DEVUELTO' | 'ATRASADO';
export type ReservationStatus =
  | 'PENDIENTE'
  | 'DISPONIBLE_RETIRO'
  | 'COMPLETADA'
  | 'CANCELADA'
  | 'VENCIDA';
export type FineStatus = 'PENDIENTE' | 'PARCIAL' | 'PAGADA' | 'CONDONADA';
export type PaymentMethod = 'EFECTIVO' | 'TRANSFERENCIA' | 'TARJETA_POS' | 'OTRO';
export type NotificationType =
  | 'RESERVA_DISPONIBLE'
  | 'PRESTAMO_VENCIDO'
  | 'MULTA_GENERADA'
  | 'SISTEMA';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: RoleCode;
  readerId: string | null;
  phone: string | null;
  isActive: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  bookCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Author {
  id: string;
  fullName: string;
  nationality: string | null;
  birthYear: number | null;
  biography: string | null;
  bookCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Book {
  id: string;
  isbn: string;
  title: string;
  subtitle: string | null;
  categoryId: string;
  categoryName?: string;
  authorIds: string[];
  authorNames?: string[];
  publisher: string;
  publicationYear: number;
  language: string;
  pages: number | null;
  edition: string | null;
  description: string;
  coverUrl: string | null;
  totalCopies?: number;
  availableCopies?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Copy {
  id: string;
  bookId: string;
  bookTitle?: string;
  bookIsbn?: string;
  code: string;
  status: CopyStatus;
  location: string;
  acquisitionDate: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Reader {
  id: string;
  profileId: string | null;
  documentId: string;
  fullName: string;
  email: string;
  phone: string | null;
  address: string | null;
  status: ReaderStatus;
  suspensionReason: string | null;
  registeredAt: string;
  activeLoansCount?: number;
  pendingReservationsCount?: number;
  pendingFinesTotal?: number;
  createdAt: string;
  updatedAt: string;
}

export interface LoanRenewal {
  id: string;
  loanId: string;
  previousDueDate: string;
  newDueDate: string;
  renewedBy: string | null;
  reason: string | null;
  renewedAt: string;
}

export interface Loan {
  id: string;
  loanCode: string;
  readerId: string;
  readerName?: string;
  readerDocumentId?: string;
  staffProfileId: string | null;
  copyId: string;
  copyCode?: string;
  bookId?: string;
  bookTitle?: string;
  conditionOnLoan: string;
  conditionOnReturn: string | null;
  loanDate: string;
  dueDate: string;
  returnedAt: string | null;
  status: LoanStatus;
  renewalCount: number;
  notes: string | null;
  renewals?: LoanRenewal[];
  createdAt: string;
  updatedAt: string;
}

export interface Reservation {
  id: string;
  reservationCode: string;
  readerId: string;
  readerName?: string;
  readerDocumentId?: string;
  bookId: string;
  bookTitle?: string;
  bookIsbn?: string;
  assignedCopyId: string | null;
  assignedCopyCode?: string | null;
  status: ReservationStatus;
  queuePosition: number | null;
  reservedAt: string;
  expiresAt: string | null;
  notifiedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Fine {
  id: string;
  loanId: string;
  loanCode?: string;
  readerId: string;
  readerName?: string;
  readerDocumentId?: string;
  daysOverdue: number;
  dailyRate: number;
  amount: number;
  paidAmount: number;
  balance: number;
  status: FineStatus;
  reason: string;
  issuedAt: string;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  receiptNumber: string;
  fineId: string;
  readerId: string;
  readerName?: string;
  readerDocumentId?: string;
  recordedBy: string;
  recordedByName?: string;
  amount: number;
  paymentMethod: PaymentMethod;
  referenceNote: string | null;
  paidAt: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  readerId: string | null;
  profileId: string | null;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorProfileId: string | null;
  actorEmail: string | null;
  actorRole: RoleCode | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface SystemSettings {
  loanDurationDays: number;
  maxActiveLoansPerReader: number;
  maxRenewalsPerLoan: number;
  renewalExtensionDays: number;
  dailyFineRate: number;
  reservationHoldDays: number;
  libraryName: string;
}

export interface DashboardMetrics {
  kpis: {
    totalTitles: number;
    totalCopies: number;
    availableCopies: number;
    loanedCopies: number;
    activeReaders: number;
    currentLoans: number;
    overdueLoans: number;
    pendingReservations: number;
    pendingFinesCount: number;
    pendingFinesAmount: number;
  };
  loansByMonth: Array<{ month: string; prestamos: number; devoluciones: number }>;
  topCategories: Array<{ name: string; count: number }>;
  topBooks: Array<{ title: string; loans: number }>;
  readerGrowth: Array<{ month: string; lectores: number }>;
  returnPunctuality: Array<{ name: string; value: number }>;
}
