import type {
  AuditLog,
  Author,
  Book,
  Category,
  Copy,
  CopyStatus,
  DashboardMetrics,
  Fine,
  Loan,
  Notification,
  Payment,
  PaymentMethod,
  Reader,
  ReaderStatus,
  Reservation,
  SessionUser,
  SystemSettings,
} from '@/types/models';

export interface BookListParams {
  search?: string;
  categoryId?: string;
  authorId?: string;
  availableOnly?: boolean;
  sortBy?: 'title' | 'publicationYear' | 'createdAt';
  sortDir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CreateBookInput {
  isbn: string;
  title: string;
  subtitle?: string | null;
  categoryId: string;
  authorIds: string[];
  publisher: string;
  publicationYear: number;
  language: string;
  pages?: number | null;
  edition?: string | null;
  description: string;
  coverUrl?: string | null;
}

export interface CreateCopyInput {
  bookId: string;
  code: string;
  status: CopyStatus;
  location: string;
  acquisitionDate: string;
  notes?: string | null;
}

export interface CreateReaderInput {
  documentId: string;
  fullName: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  status: ReaderStatus;
  suspensionReason?: string | null;
  profileId?: string | null;
}

export interface ReportFilter {
  from?: string;
  to?: string;
}

export interface IBiblioRepository {
  // Auth / Usuarios locales o perfil
  authenticateLocal?(email: string, password: string): Promise<SessionUser | null>;
  getUserById?(id: string): Promise<SessionUser | null>;
  registerReaderAccount?(input: {
    fullName: string;
    documentId: string;
    email: string;
    phone?: string;
    address?: string;
    password: string;
  }): Promise<{ user: SessionUser; reader: Reader }>;
  requestPasswordRecovery?(email: string): Promise<{ tokenGenerated: boolean }>;

  // Categorías
  listCategories(): Promise<Category[]>;
  createCategory(input: { name: string; description?: string | null }, actor: SessionUser): Promise<Category>;
  updateCategory(id: string, input: { name: string; description?: string | null }, actor: SessionUser): Promise<Category>;
  deleteCategory(id: string, actor: SessionUser): Promise<void>;

  // Autores
  listAuthors(search?: string): Promise<Author[]>;
  createAuthor(
    input: { fullName: string; nationality?: string | null; birthYear?: number | null; biography?: string | null },
    actor: SessionUser
  ): Promise<Author>;
  updateAuthor(
    id: string,
    input: { fullName: string; nationality?: string | null; birthYear?: number | null; biography?: string | null },
    actor: SessionUser
  ): Promise<Author>;
  deleteAuthor(id: string, actor: SessionUser): Promise<void>;

  // Libros
  listBooks(params: BookListParams): Promise<PaginatedResult<Book>>;
  getBookById(id: string): Promise<Book | null>;
  createBook(input: CreateBookInput, actor: SessionUser): Promise<Book>;
  updateBook(id: string, input: CreateBookInput, actor: SessionUser): Promise<Book>;
  deleteBook(id: string, actor: SessionUser): Promise<void>;

  // Ejemplares
  listCopies(params?: { bookId?: string; status?: CopyStatus; search?: string }): Promise<Copy[]>;
  createCopy(input: CreateCopyInput, actor: SessionUser): Promise<Copy>;
  updateCopy(id: string, input: Partial<CreateCopyInput>, actor: SessionUser): Promise<Copy>;
  deleteCopy(id: string, actor: SessionUser): Promise<void>;

  // Lectores
  listReaders(params?: { search?: string; status?: ReaderStatus }): Promise<Reader[]>;
  getReaderById(id: string): Promise<Reader | null>;
  getReaderHistory(id: string): Promise<{
    reader: Reader;
    loans: Loan[];
    reservations: Reservation[];
    fines: Fine[];
    payments: Payment[];
    notifications: Notification[];
  }>;
  createReader(input: CreateReaderInput, actor: SessionUser): Promise<Reader>;
  updateReader(id: string, input: Partial<CreateReaderInput>, actor: SessionUser): Promise<Reader>;
  setReaderStatus(
    id: string,
    status: ReaderStatus,
    suspensionReason: string | null,
    actor: SessionUser
  ): Promise<Reader>;

  // Circulación: Préstamos, Devoluciones y Renovaciones
  listLoans(params?: { readerId?: string; status?: string; search?: string }): Promise<Loan[]>;
  createLoan(
    input: { readerId: string; copyId: string; conditionOnLoan: string; notes?: string | null },
    actor: SessionUser
  ): Promise<Loan>;
  returnLoan(
    loanId: string,
    input: { conditionOnReturn: string; notes?: string | null },
    actor: SessionUser
  ): Promise<{ loan: Loan; daysOverdue: number; fine: Fine | null; assignedReservation: Reservation | null }>;
  renewLoan(loanId: string, reason: string, actor: SessionUser): Promise<Loan>;

  // Reservas y Cola de Espera
  listReservations(params?: { readerId?: string; bookId?: string; status?: string }): Promise<Reservation[]>;
  createReservation(
    input: { readerId: string; bookId: string; notes?: string | null },
    actor: SessionUser
  ): Promise<Reservation>;
  cancelReservation(reservationId: string, actor: SessionUser): Promise<Reservation>;

  // Multas y Pagos Administrativos
  listFines(params?: { readerId?: string; status?: string }): Promise<Fine[]>;
  listPayments(params?: { readerId?: string; fineId?: string }): Promise<Payment[]>;
  recordFinePayment(
    fineId: string,
    input: { amount: number; paymentMethod: PaymentMethod; referenceNote?: string | null },
    actor: SessionUser
  ): Promise<{ payment: Payment; fine: Fine }>;

  // Notificaciones
  listNotifications(readerId: string): Promise<Notification[]>;
  markNotificationRead(notificationId: string, readerId: string): Promise<void>;

  // Dashboard, Reportes, Auditoría y Configuración
  getDashboardMetrics(): Promise<DashboardMetrics>;
  getReportData(
    type: 'inventory' | 'loans' | 'returns' | 'readers' | 'fines' | 'reservations',
    filter: ReportFilter
  ): Promise<Array<Record<string, string | number>>>;
  listAuditLogs(limit?: number): Promise<AuditLog[]>;
  getSettings(): Promise<SystemSettings>;
  updateSettings(settings: SystemSettings, actor: SessionUser): Promise<SystemSettings>;
}
