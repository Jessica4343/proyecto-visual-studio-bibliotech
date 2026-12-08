export type UserRole = 'admin' | 'librarian' | 'reader';

export type ReaderType = 'estudiante' | 'docente' | 'administrativo' | 'publico_general';

export type CopyPhysicalCondition = 'nuevo' | 'bueno' | 'regular' | 'deteriorado';

export type CopyStatus =
  | 'disponible'
  | 'prestado'
  | 'reservado'
  | 'en_reparacion'
  | 'extraviado'
  | 'dado_de_baja';

export type LoanStatus = 'activo' | 'devuelto' | 'vencido' | 'cancelado';

export type LoanItemStatus = 'prestado' | 'devuelto' | 'extraviado';

export type ReservationStatus =
  | 'pendiente'
  | 'disponible_retiro'
  | 'completada'
  | 'cancelada'
  | 'expirada';

export type FineReason = 'retraso' | 'dano' | 'extravio' | 'otro';

export type FineStatus = 'pendiente' | 'pagada' | 'anulada';

export type PaymentMethod =
  | 'efectivo_administrativo'
  | 'transferencia_verificada'
  | 'otro_comprobado';

export type NotificationType =
  | 'prestamo_confirmado'
  | 'devolucion_proxima'
  | 'prestamo_vencido'
  | 'reserva_disponible'
  | 'reserva_por_expirar'
  | 'multa_pendiente'
  | 'sistema';

export type InventoryMovementType =
  | 'adquisicion'
  | 'prestamo'
  | 'devolucion'
  | 'reserva_asignada'
  | 'reserva_liberada'
  | 'reparacion'
  | 'extravio'
  | 'baja'
  | 'ajuste';

export interface RoleRecord {
  id: UserRole;
  name: string;
  description: string | null;
}

export interface Profile {
  id: string;
  role_id: UserRole;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReaderTypeConfig {
  key: ReaderType;
  label: string;
  maxLoans: number;
  loanDays: number;
}

export interface LibrarySettings {
  id: number;
  library_name: string;
  logo_url: string | null;
  address: string;
  phone: string;
  email: string;
  opening_hours: string;
  working_days: string[];
  non_working_days: string[];
  max_loans_per_reader: number;
  loan_duration_days: number;
  daily_fine_usd: number;
  reservation_pickup_days: number;
  reader_types: ReaderTypeConfig[];
  loan_policies: string;
  email_notifications_enabled: boolean;
  updated_by: string | null;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Author {
  id: string;
  first_name: string;
  last_name: string;
  nationality: string | null;
  biography: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Publisher {
  id: string;
  name: string;
  country: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Book {
  id: string;
  isbn: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  category_id: string;
  publisher_id: string;
  publication_year: number | null;
  pages: number | null;
  language: string;
  physical_location: string;
  cover_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  // Relaciones y métricas calculadas
  category?: Category | null;
  publisher?: Publisher | null;
  authors?: Author[];
  total_copies: number;
  available_copies: number;
  loaned_copies: number;
  reserved_copies: number;
  unavailable_copies: number;
}

export interface BookCopy {
  id: string;
  book_id: string;
  copy_code: string;
  barcode: string | null;
  physical_condition: CopyPhysicalCondition;
  location: string;
  acquisition_date: string;
  status: CopyStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  book?: Pick<Book, 'id' | 'isbn' | 'title' | 'physical_location' | 'cover_url'> | null;
}

export interface Reader {
  id: string;
  profile_id: string | null;
  identification: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  email: string;
  phone: string;
  address: string;
  reader_type: ReaderType;
  registered_at: string;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface LoanItem {
  id: string;
  loan_id: string;
  copy_id: string;
  book_id: string;
  status: LoanItemStatus;
  returned_at: string | null;
  created_at: string;
  copy?: BookCopy | null;
  book?: Pick<Book, 'id' | 'title' | 'isbn'> | null;
}

export interface Loan {
  id: string;
  loan_code: string;
  reader_id: string;
  librarian_id: string;
  loan_date: string;
  due_date: string;
  status: LoanStatus;
  observations: string | null;
  created_at: string;
  updated_at: string;
  reader?: Reader | null;
  librarian?: Pick<Profile, 'id' | 'full_name' | 'email'> | null;
  items?: LoanItem[];
}

export interface ReturnRecord {
  id: string;
  loan_id: string;
  loan_item_id: string;
  copy_id: string;
  reader_id: string;
  librarian_id: string;
  return_date: string;
  days_overdue: number;
  fine_amount: number;
  physical_condition_on_return: CopyPhysicalCondition;
  observations: string | null;
  receipt_code: string;
  created_at: string;
  loan?: Pick<Loan, 'id' | 'loan_code' | 'due_date' | 'loan_date'> | null;
  copy?: BookCopy | null;
  reader?: Reader | null;
  librarian?: Pick<Profile, 'id' | 'full_name'> | null;
}

export interface Reservation {
  id: string;
  reader_id: string;
  book_id: string;
  assigned_copy_id: string | null;
  requested_at: string;
  available_at: string | null;
  expires_at: string | null;
  status: ReservationStatus;
  observations: string | null;
  created_at: string;
  updated_at: string;
  reader?: Reader | null;
  book?: Pick<Book, 'id' | 'title' | 'isbn' | 'cover_url'> | null;
  assigned_copy?: Pick<BookCopy, 'id' | 'copy_code' | 'location'> | null;
}

export interface Fine {
  id: string;
  reader_id: string;
  loan_id: string | null;
  return_id: string | null;
  reason: FineReason;
  description: string;
  fine_date: string;
  amount: number;
  paid_amount: number;
  status: FineStatus;
  observations: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  reader?: Reader | null;
  loan?: Pick<Loan, 'id' | 'loan_code'> | null;
}

export interface FinePayment {
  id: string;
  fine_id: string;
  reader_id: string;
  registered_by: string;
  amount: number;
  payment_method: PaymentMethod;
  receipt_code: string;
  notes: string | null;
  paid_at: string;
  created_at: string;
  registrar?: Pick<Profile, 'id' | 'full_name'> | null;
}

export interface NotificationItem {
  id: string;
  recipient_profile_id: string | null;
  reader_id: string | null;
  type: NotificationType;
  title: string;
  message: string;
  is_read: boolean;
  email_status: 'pendiente_integracion' | 'enviado' | 'error';
  reference_type: string | null;
  reference_id: string | null;
  created_at: string;
}

export interface InventoryMovement {
  id: string;
  copy_id: string;
  book_id: string;
  movement_type: InventoryMovementType;
  previous_status: string | null;
  new_status: string;
  reference_id: string | null;
  notes: string | null;
  performed_by: string | null;
  created_at: string;
  copy?: Pick<BookCopy, 'id' | 'copy_code'> | null;
  book?: Pick<Book, 'id' | 'title' | 'isbn'> | null;
  performer?: Pick<Profile, 'id' | 'full_name'> | null;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

export interface DashboardMetrics {
  totalBooks: number;
  totalCopies: number;
  availableCopies: number;
  loanedCopies: number;
  totalReaders: number;
  activeLoans: number;
  overdueLoans: number;
  pendingReservations: number;
  pendingFinesCount: number;
  pendingFinesTotalUsd: number;
  monthlyLoans: Array<{ month: string; loans: number; returns: number }>;
  booksByCategory: Array<{ name: string; books: number; copies: number }>;
  topRequestedBooks: Array<{ title: string; count: number }>;
  recentLoans: Loan[];
  upcomingReturns: Loan[];
  overdueAlerts: Loan[];
  recentActivity: InventoryMovement[];
}
