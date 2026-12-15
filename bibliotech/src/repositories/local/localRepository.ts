import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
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
import type {
  BookListParams,
  CreateBookInput,
  CreateCopyInput,
  CreateReaderInput,
  IBiblioRepository,
  PaginatedResult,
  ReportFilter,
} from '@/repositories/types';
import {
  assertLoanEligibility,
  assertRenewalEligibility,
  assertReservationEligibility,
  calculateDaysOverdue,
  calculateDueDate,
  calculateFineAmountCents,
  centsToDecimal,
  decimalToCents,
  DomainRuleError,
  sanitizeText,
  slugify,
  validateFinePayment,
} from '@/domain/rules';
import { createInitialLocalState, type LocalDatabaseState } from '@/repositories/local/demoData';
import { hashPassword, verifyPassword } from '@/lib/auth/crypto';
import { shouldSeedDemoData } from '@/lib/env';

let writeMutex: Promise<void> = Promise.resolve();

function withLock<T>(fn: () => T | Promise<T>): Promise<T> {
  const next = writeMutex.then(fn, fn);
  writeMutex = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function getDataFilePath(): string {
  const configured = process.env.BIBLIOTECH_DATA_FILE?.trim();
  if (configured) {
    return path.isAbsolute(configured) ? configured : path.join(process.cwd(), configured);
  }
  if (process.env.VERCEL === '1') {
    return path.join(os.tmpdir(), 'bibliotech.db.json');
  }
  return path.join(process.cwd(), 'data', 'bibliotech.db.json');
}

function loadState(): LocalDatabaseState {
  const filePath = getDataFilePath();
  if (!fs.existsSync(filePath)) {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const initial = createInitialLocalState(shouldSeedDemoData());
    saveState(initial);
    return initial;
  }
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw) as LocalDatabaseState;
}

function saveState(state: LocalDatabaseState): void {
  const filePath = getDataFilePath();
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function shortId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

function codeStamp(prefix: string): string {
  const d = new Date();
  const ymd = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
  return `${prefix}-${ymd}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function pushAudit(
  state: LocalDatabaseState,
  actor: SessionUser | null,
  action: string,
  entityType: string,
  entityId: string | null,
  summary: string,
  metadata: Record<string, unknown> = {}
): void {
  state.auditLogs.unshift({
    id: shortId('aud'),
    actorProfileId: actor?.id ?? null,
    actorEmail: actor?.email ?? null,
    actorRole: actor?.role ?? null,
    action,
    entityType,
    entityId,
    summary,
    metadata,
    createdAt: new Date().toISOString(),
  });
}

function enrichBook(state: LocalDatabaseState, book: Book): Book {
  const category = state.categories.find((c) => c.id === book.categoryId);
  const authorNames = book.authorIds
    .map((aid) => state.authors.find((a) => a.id === aid)?.fullName)
    .filter((n): n is string => Boolean(n));
  const bookCopies = state.copies.filter((c) => c.bookId === book.id);
  return {
    ...book,
    categoryName: category?.name ?? 'Sin categoría',
    authorNames,
    totalCopies: bookCopies.length,
    availableCopies: bookCopies.filter((c) => c.status === 'DISPONIBLE').length,
  };
}

function enrichCopy(state: LocalDatabaseState, copy: Copy): Copy {
  const book = state.books.find((b) => b.id === copy.bookId);
  return {
    ...copy,
    bookTitle: book?.title ?? 'Título no encontrado',
    bookIsbn: book?.isbn ?? '',
  };
}

function enrichReader(state: LocalDatabaseState, reader: Reader): Reader {
  const activeLoansCount = state.loans.filter(
    (l) => l.readerId === reader.id && (l.status === 'ACTIVO' || l.status === 'ATRASADO')
  ).length;
  const pendingReservationsCount = state.reservations.filter(
    (r) => r.readerId === reader.id && (r.status === 'PENDIENTE' || r.status === 'DISPONIBLE_RETIRO')
  ).length;
  const pendingFinesCents = state.fines
    .filter((f) => f.readerId === reader.id && (f.status === 'PENDIENTE' || f.status === 'PARCIAL'))
    .reduce((acc, f) => acc + (decimalToCents(f.amount) - decimalToCents(f.paidAmount)), 0);

  return {
    ...reader,
    activeLoansCount,
    pendingReservationsCount,
    pendingFinesTotal: centsToDecimal(pendingFinesCents),
  };
}

function enrichLoan(state: LocalDatabaseState, loan: Loan): Loan {
  const reader = state.readers.find((r) => r.id === loan.readerId);
  const copy = state.copies.find((c) => c.id === loan.copyId);
  const book = copy ? state.books.find((b) => b.id === copy.bookId) : undefined;
  let computedStatus = loan.status;
  if (loan.status === 'ACTIVO' && Date.now() > new Date(loan.dueDate).getTime()) {
    computedStatus = 'ATRASADO';
  }
  return {
    ...loan,
    status: computedStatus,
    readerName: reader?.fullName ?? 'Lector',
    readerDocumentId: reader?.documentId ?? '',
    copyCode: copy?.code ?? '',
    bookId: book?.id ?? '',
    bookTitle: book?.title ?? 'Libro',
  };
}

function enrichReservation(state: LocalDatabaseState, res: Reservation): Reservation {
  const reader = state.readers.find((r) => r.id === res.readerId);
  const book = state.books.find((b) => b.id === res.bookId);
  const copy = res.assignedCopyId ? state.copies.find((c) => c.id === res.assignedCopyId) : null;
  return {
    ...res,
    readerName: reader?.fullName ?? 'Lector',
    readerDocumentId: reader?.documentId ?? '',
    bookTitle: book?.title ?? 'Libro',
    bookIsbn: book?.isbn ?? '',
    assignedCopyCode: copy?.code ?? null,
  };
}

function enrichFine(state: LocalDatabaseState, fine: Fine): Fine {
  const reader = state.readers.find((r) => r.id === fine.readerId);
  const loan = state.loans.find((l) => l.id === fine.loanId);
  const balanceCents = decimalToCents(fine.amount) - decimalToCents(fine.paidAmount);
  return {
    ...fine,
    loanCode: loan?.loanCode ?? '',
    readerName: reader?.fullName ?? 'Lector',
    readerDocumentId: reader?.documentId ?? '',
    balance: centsToDecimal(Math.max(0, balanceCents)),
  };
}

function enrichPayment(state: LocalDatabaseState, pay: Payment): Payment {
  const reader = state.readers.find((r) => r.id === pay.readerId);
  const staff = state.users.find((u) => u.id === pay.recordedBy);
  return {
    ...pay,
    readerName: reader?.fullName ?? 'Lector',
    readerDocumentId: reader?.documentId ?? '',
    recordedByName: pay.recordedByName ?? staff?.fullName ?? 'Personal autorizado',
  };
}

function inDateRange(isoDate: string, filter: ReportFilter): boolean {
  const value = isoDate.slice(0, 10);
  if (filter.from && value < filter.from) return false;
  if (filter.to && value > filter.to) return false;
  return true;
}

export class LocalRepository implements IBiblioRepository {
  async authenticateLocal(email: string, password: string): Promise<SessionUser | null> {
    const state = loadState();
    const normalized = email.trim().toLowerCase();
    const user = state.users.find((u) => u.email.toLowerCase() === normalized);
    if (!user || !user.isActive) return null;
    if (!verifyPassword(password, user.passwordHash)) return null;
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      readerId: user.readerId,
      phone: user.phone,
      isActive: user.isActive,
    };
  }

  async getUserById(id: string): Promise<SessionUser | null> {
    const state = loadState();
    const user = state.users.find((u) => u.id === id);
    if (!user) return null;
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      readerId: user.readerId,
      phone: user.phone,
      isActive: user.isActive,
    };
  }

  async registerReaderAccount(input: {
    fullName: string;
    documentId: string;
    email: string;
    phone?: string;
    address?: string;
    password: string;
  }): Promise<{ user: SessionUser; reader: Reader }> {
    return withLock(() => {
      const state = loadState();
      const email = sanitizeText(input.email).toLowerCase();
      const documentId = sanitizeText(input.documentId);
      const fullName = sanitizeText(input.fullName);

      if (state.users.some((u) => u.email.toLowerCase() === email) || state.readers.some((r) => r.email.toLowerCase() === email)) {
        throw new DomainRuleError('DUPLICATE_EMAIL', 'Ya existe una cuenta registrada con ese correo electrónico.', 409);
      }
      if (state.readers.some((r) => r.documentId.toLowerCase() === documentId.toLowerCase())) {
        throw new DomainRuleError('DUPLICATE_DOCUMENT', 'Ya existe un lector registrado con ese documento de identificación.', 409);
      }

      const now = new Date().toISOString();
      const userId = shortId('usr');
      const readerId = shortId('rdr');

      const reader: Reader = {
        id: readerId,
        profileId: userId,
        documentId,
        fullName,
        email,
        phone: input.phone ? sanitizeText(input.phone) : null,
        address: input.address ? sanitizeText(input.address) : null,
        status: 'ACTIVO',
        suspensionReason: null,
        registeredAt: now,
        createdAt: now,
        updatedAt: now,
      };

      state.readers.push(reader);
      state.users.push({
        id: userId,
        email,
        fullName,
        role: 'LECTOR',
        phone: reader.phone,
        passwordHash: hashPassword(input.password),
        readerId,
        isActive: true,
        createdAt: now,
      });

      state.notifications.unshift({
        id: shortId('not'),
        readerId,
        profileId: userId,
        type: 'SISTEMA',
        title: 'Cuenta de lector creada',
        message: 'Bienvenido a BiblioTech. Ya puedes reservar libros y consultar tu historial.',
        isRead: false,
        createdAt: now,
      });

      const sessionUser: SessionUser = {
        id: userId,
        email,
        fullName,
        role: 'LECTOR',
        readerId,
        phone: reader.phone,
        isActive: true,
      };

      pushAudit(state, sessionUser, 'READER_SELF_REGISTERED', 'readers', readerId, `Registro de nuevo lector ${fullName} (${email})`);
      saveState(state);

      return { user: sessionUser, reader: enrichReader(state, reader) };
    });
  }

  async requestPasswordRecovery(email: string): Promise<{ tokenGenerated: boolean }> {
    return withLock(() => {
      const state = loadState();
      const normalized = email.trim().toLowerCase();
      const exists = state.users.some((u) => u.email.toLowerCase() === normalized);
      if (exists) {
        state.passwordResetRequests.push({ email: normalized, requestedAt: new Date().toISOString() });
        pushAudit(state, null, 'PASSWORD_RECOVERY_REQUESTED', 'profiles', null, `Solicitud de recuperación de contraseña para ${normalized}`);
        saveState(state);
      }
      return { tokenGenerated: exists };
    });
  }

  // ==================== CATEGORÍAS ====================
  async listCategories(): Promise<Category[]> {
    const state = loadState();
    return state.categories
      .map((c) => ({
        ...c,
        bookCount: state.books.filter((b) => b.categoryId === c.id).length,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }

  async createCategory(input: { name: string; description?: string | null }, actor: SessionUser): Promise<Category> {
    return withLock(() => {
      const state = loadState();
      const name = sanitizeText(input.name);
      const slug = slugify(name);
      if (state.categories.some((c) => c.name.toLowerCase() === name.toLowerCase() || c.slug === slug)) {
        throw new DomainRuleError('DUPLICATE_CATEGORY', 'Ya existe una categoría con ese nombre.', 409);
      }
      const now = new Date().toISOString();
      const category: Category = {
        id: shortId('cat'),
        name,
        slug,
        description: input.description ? sanitizeText(input.description) : null,
        createdAt: now,
        updatedAt: now,
      };
      state.categories.push(category);
      pushAudit(state, actor, 'CATEGORY_CREATED', 'categories', category.id, `Categoría creada: ${name}`);
      saveState(state);
      return { ...category, bookCount: 0 };
    });
  }

  async updateCategory(id: string, input: { name: string; description?: string | null }, actor: SessionUser): Promise<Category> {
    return withLock(() => {
      const state = loadState();
      const category = state.categories.find((c) => c.id === id);
      if (!category) throw new DomainRuleError('CATEGORY_NOT_FOUND', 'Categoría no encontrada.', 404);
      const name = sanitizeText(input.name);
      const slug = slugify(name);
      if (state.categories.some((c) => c.id !== id && (c.name.toLowerCase() === name.toLowerCase() || c.slug === slug))) {
        throw new DomainRuleError('DUPLICATE_CATEGORY', 'Ya existe otra categoría con ese nombre.', 409);
      }
      category.name = name;
      category.slug = slug;
      category.description = input.description ? sanitizeText(input.description) : null;
      category.updatedAt = new Date().toISOString();
      pushAudit(state, actor, 'CATEGORY_UPDATED', 'categories', id, `Categoría actualizada: ${name}`);
      saveState(state);
      return { ...category, bookCount: state.books.filter((b) => b.categoryId === id).length };
    });
  }

  async deleteCategory(id: string, actor: SessionUser): Promise<void> {
    return withLock(() => {
      const state = loadState();
      const idx = state.categories.findIndex((c) => c.id === id);
      if (idx === -1) throw new DomainRuleError('CATEGORY_NOT_FOUND', 'Categoría no encontrada.', 404);
      const dependentBooks = state.books.filter((b) => b.categoryId === id).length;
      if (dependentBooks > 0) {
        throw new DomainRuleError(
          'CATEGORY_HAS_DEPENDENCIES',
          `No se puede eliminar la categoría porque tiene ${dependentBooks} libro(s) asociados.`,
          409
        );
      }
      const [removed] = state.categories.splice(idx, 1);
      pushAudit(state, actor, 'CATEGORY_DELETED', 'categories', id, `Categoría eliminada: ${removed?.name ?? id}`);
      saveState(state);
    });
  }

  // ==================== AUTORES ====================
  async listAuthors(search?: string): Promise<Author[]> {
    const state = loadState();
    const q = search?.trim().toLowerCase() ?? '';
    return state.authors
      .filter((a) => !q || a.fullName.toLowerCase().includes(q) || (a.nationality ?? '').toLowerCase().includes(q))
      .map((a) => ({
        ...a,
        bookCount: state.books.filter((b) => b.authorIds.includes(a.id)).length,
      }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'es'));
  }

  async createAuthor(
    input: { fullName: string; nationality?: string | null; birthYear?: number | null; biography?: string | null },
    actor: SessionUser
  ): Promise<Author> {
    return withLock(() => {
      const state = loadState();
      const fullName = sanitizeText(input.fullName);
      if (state.authors.some((a) => a.fullName.toLowerCase() === fullName.toLowerCase())) {
        throw new DomainRuleError('DUPLICATE_AUTHOR', 'Ya existe un autor registrado con ese nombre.', 409);
      }
      const now = new Date().toISOString();
      const author: Author = {
        id: shortId('aut'),
        fullName,
        nationality: input.nationality ? sanitizeText(input.nationality) : null,
        birthYear: input.birthYear ?? null,
        biography: input.biography ? sanitizeText(input.biography) : null,
        createdAt: now,
        updatedAt: now,
      };
      state.authors.push(author);
      pushAudit(state, actor, 'AUTHOR_CREATED', 'authors', author.id, `Autor registrado: ${fullName}`);
      saveState(state);
      return { ...author, bookCount: 0 };
    });
  }

  async updateAuthor(
    id: string,
    input: { fullName: string; nationality?: string | null; birthYear?: number | null; biography?: string | null },
    actor: SessionUser
  ): Promise<Author> {
    return withLock(() => {
      const state = loadState();
      const author = state.authors.find((a) => a.id === id);
      if (!author) throw new DomainRuleError('AUTHOR_NOT_FOUND', 'Autor no encontrado.', 404);
      const fullName = sanitizeText(input.fullName);
      author.fullName = fullName;
      author.nationality = input.nationality ? sanitizeText(input.nationality) : null;
      author.birthYear = input.birthYear ?? null;
      author.biography = input.biography ? sanitizeText(input.biography) : null;
      author.updatedAt = new Date().toISOString();
      pushAudit(state, actor, 'AUTHOR_UPDATED', 'authors', id, `Autor actualizado: ${fullName}`);
      saveState(state);
      return { ...author, bookCount: state.books.filter((b) => b.authorIds.includes(id)).length };
    });
  }

  async deleteAuthor(id: string, actor: SessionUser): Promise<void> {
    return withLock(() => {
      const state = loadState();
      const idx = state.authors.findIndex((a) => a.id === id);
      if (idx === -1) throw new DomainRuleError('AUTHOR_NOT_FOUND', 'Autor no encontrado.', 404);
      const linkedBooks = state.books.filter((b) => b.authorIds.includes(id)).length;
      if (linkedBooks > 0) {
        throw new DomainRuleError(
          'AUTHOR_HAS_DEPENDENCIES',
          `No se puede eliminar el autor porque está asociado a ${linkedBooks} libro(s).`,
          409
        );
      }
      const [removed] = state.authors.splice(idx, 1);
      pushAudit(state, actor, 'AUTHOR_DELETED', 'authors', id, `Autor eliminado: ${removed?.fullName ?? id}`);
      saveState(state);
    });
  }

  // ==================== LIBROS ====================
  async listBooks(params: BookListParams): Promise<PaginatedResult<Book>> {
    const state = loadState();
    const q = params.search?.trim().toLowerCase() ?? '';
    let enriched = state.books.map((b) => enrichBook(state, b));

    if (q) {
      enriched = enriched.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.isbn.toLowerCase().includes(q) ||
          b.publisher.toLowerCase().includes(q) ||
          (b.authorNames ?? []).some((an) => an.toLowerCase().includes(q)) ||
          (b.categoryName ?? '').toLowerCase().includes(q)
      );
    }
    if (params.categoryId) {
      enriched = enriched.filter((b) => b.categoryId === params.categoryId);
    }
    if (params.authorId) {
      enriched = enriched.filter((b) => b.authorIds.includes(params.authorId!));
    }
    if (params.availableOnly) {
      enriched = enriched.filter((b) => (b.availableCopies ?? 0) > 0);
    }

    const sortBy = params.sortBy ?? 'title';
    const sortDir = params.sortDir ?? 'asc';
    enriched.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'publicationYear') cmp = a.publicationYear - b.publicationYear;
      else if (sortBy === 'createdAt') cmp = a.createdAt.localeCompare(b.createdAt);
      else cmp = a.title.localeCompare(b.title, 'es');
      return sortDir === 'desc' ? -cmp : cmp;
    });

    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 12));
    const total = enriched.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const start = (page - 1) * pageSize;

    return {
      items: enriched.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      totalPages,
    };
  }

  async getBookById(id: string): Promise<Book | null> {
    const state = loadState();
    const book = state.books.find((b) => b.id === id);
    return book ? enrichBook(state, book) : null;
  }

  async createBook(input: CreateBookInput, actor: SessionUser): Promise<Book> {
    return withLock(() => {
      const state = loadState();
      const isbn = sanitizeText(input.isbn);
      if (state.books.some((b) => b.isbn.toLowerCase() === isbn.toLowerCase())) {
        throw new DomainRuleError('DUPLICATE_ISBN', `Ya existe un libro registrado con el ISBN ${isbn}.`, 409);
      }
      if (!state.categories.some((c) => c.id === input.categoryId)) {
        throw new DomainRuleError('CATEGORY_NOT_FOUND', 'La categoría seleccionada no existe.', 400);
      }
      const uniqueAuthorIds = Array.from(new Set(input.authorIds));
      if (uniqueAuthorIds.length === 0 || uniqueAuthorIds.some((aid) => !state.authors.some((a) => a.id === aid))) {
        throw new DomainRuleError('AUTHOR_NOT_FOUND', 'Uno o más autores seleccionados no existen.', 400);
      }

      const now = new Date().toISOString();
      const book: Book = {
        id: shortId('bk'),
        isbn,
        title: sanitizeText(input.title),
        subtitle: input.subtitle ? sanitizeText(input.subtitle) : null,
        categoryId: input.categoryId,
        authorIds: uniqueAuthorIds,
        publisher: sanitizeText(input.publisher),
        publicationYear: input.publicationYear,
        language: sanitizeText(input.language || 'Español'),
        pages: input.pages ?? null,
        edition: input.edition ? sanitizeText(input.edition) : null,
        description: sanitizeText(input.description),
        coverUrl: input.coverUrl ? input.coverUrl.trim() : null,
        createdAt: now,
        updatedAt: now,
      };
      state.books.unshift(book);
      pushAudit(state, actor, 'BOOK_CREATED', 'books', book.id, `Libro creado: ${book.title} (ISBN ${book.isbn})`);
      saveState(state);
      return enrichBook(state, book);
    });
  }

  async updateBook(id: string, input: CreateBookInput, actor: SessionUser): Promise<Book> {
    return withLock(() => {
      const state = loadState();
      const book = state.books.find((b) => b.id === id);
      if (!book) throw new DomainRuleError('BOOK_NOT_FOUND', 'Libro no encontrado.', 404);
      const isbn = sanitizeText(input.isbn);
      if (state.books.some((b) => b.id !== id && b.isbn.toLowerCase() === isbn.toLowerCase())) {
        throw new DomainRuleError('DUPLICATE_ISBN', `Ya existe otro libro con el ISBN ${isbn}.`, 409);
      }
      book.isbn = isbn;
      book.title = sanitizeText(input.title);
      book.subtitle = input.subtitle ? sanitizeText(input.subtitle) : null;
      book.categoryId = input.categoryId;
      book.authorIds = Array.from(new Set(input.authorIds));
      book.publisher = sanitizeText(input.publisher);
      book.publicationYear = input.publicationYear;
      book.language = sanitizeText(input.language || 'Español');
      book.pages = input.pages ?? null;
      book.edition = input.edition ? sanitizeText(input.edition) : null;
      book.description = sanitizeText(input.description);
      if (input.coverUrl !== undefined) {
        book.coverUrl = input.coverUrl ? input.coverUrl.trim() : null;
      }
      book.updatedAt = new Date().toISOString();

      pushAudit(state, actor, 'BOOK_UPDATED', 'books', id, `Libro actualizado: ${book.title}`);
      saveState(state);
      return enrichBook(state, book);
    });
  }

  async deleteBook(id: string, actor: SessionUser): Promise<void> {
    return withLock(() => {
      const state = loadState();
      const idx = state.books.findIndex((b) => b.id === id);
      if (idx === -1) throw new DomainRuleError('BOOK_NOT_FOUND', 'Libro no encontrado.', 404);
      const copyCount = state.copies.filter((c) => c.bookId === id).length;
      if (copyCount > 0) {
        throw new DomainRuleError(
          'BOOK_HAS_COPIES',
          `No se puede eliminar el libro porque posee ${copyCount} ejemplar(es) registrados en inventario.`,
          409
        );
      }
      const resCount = state.reservations.filter((r) => r.bookId === id).length;
      if (resCount > 0) {
        throw new DomainRuleError(
          'BOOK_HAS_RESERVATIONS',
          'No se puede eliminar el libro porque cuenta con historial de reservas.',
          409
        );
      }
      const [removed] = state.books.splice(idx, 1);
      pushAudit(state, actor, 'BOOK_DELETED', 'books', id, `Libro eliminado: ${removed?.title ?? id}`);
      saveState(state);
    });
  }

  // ==================== EJEMPLARES ====================
  async listCopies(params?: { bookId?: string; status?: CopyStatus; search?: string }): Promise<Copy[]> {
    const state = loadState();
    const q = params?.search?.trim().toLowerCase() ?? '';
    return state.copies
      .map((c) => enrichCopy(state, c))
      .filter((c) => {
        if (params?.bookId && c.bookId !== params.bookId) return false;
        if (params?.status && c.status !== params.status) return false;
        if (
          q &&
          !c.code.toLowerCase().includes(q) &&
          !(c.bookTitle ?? '').toLowerCase().includes(q) &&
          !c.location.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.code.localeCompare(b.code));
  }

  async createCopy(input: CreateCopyInput, actor: SessionUser): Promise<Copy> {
    return withLock(() => {
      const state = loadState();
      if (!state.books.some((b) => b.id === input.bookId)) {
        throw new DomainRuleError('BOOK_NOT_FOUND', 'El libro asociado no existe.', 404);
      }
      const code = sanitizeText(input.code).toUpperCase();
      if (state.copies.some((c) => c.code.toUpperCase() === code)) {
        throw new DomainRuleError('DUPLICATE_COPY_CODE', `El código de ejemplar ${code} ya existe.`, 409);
      }
      const now = new Date().toISOString();
      const copy: Copy = {
        id: shortId('cp'),
        bookId: input.bookId,
        code,
        status: input.status,
        location: sanitizeText(input.location),
        acquisitionDate: input.acquisitionDate,
        notes: input.notes ? sanitizeText(input.notes) : null,
        createdAt: now,
        updatedAt: now,
      };
      state.copies.unshift(copy);
      pushAudit(state, actor, 'COPY_CREATED', 'copies', copy.id, `Ejemplar creado: ${code}`);
      saveState(state);
      return enrichCopy(state, copy);
    });
  }

  async updateCopy(id: string, input: Partial<CreateCopyInput>, actor: SessionUser): Promise<Copy> {
    return withLock(() => {
      const state = loadState();
      const copy = state.copies.find((c) => c.id === id);
      if (!copy) throw new DomainRuleError('COPY_NOT_FOUND', 'Ejemplar no encontrado.', 404);
      if (input.code) {
        const nextCode = sanitizeText(input.code).toUpperCase();
        if (state.copies.some((c) => c.id !== id && c.code.toUpperCase() === nextCode)) {
          throw new DomainRuleError('DUPLICATE_COPY_CODE', `El código ${nextCode} ya pertenece a otro ejemplar.`, 409);
        }
        copy.code = nextCode;
      }
      if (input.status) {
        const hasActiveLoan = state.loans.some(
          (l) => l.copyId === id && (l.status === 'ACTIVO' || l.status === 'ATRASADO')
        );
        if (hasActiveLoan && input.status === 'DISPONIBLE') {
          throw new DomainRuleError(
            'COPY_IN_ACTIVE_LOAN',
            'No puede marcar como disponible un ejemplar con préstamo activo; registre su devolución.',
            409
          );
        }
        copy.status = input.status;
      }
      if (input.location) copy.location = sanitizeText(input.location);
      if (input.acquisitionDate) copy.acquisitionDate = input.acquisitionDate;
      if (input.notes !== undefined) copy.notes = input.notes ? sanitizeText(input.notes) : null;
      copy.updatedAt = new Date().toISOString();

      pushAudit(state, actor, 'COPY_UPDATED', 'copies', id, `Ejemplar actualizado: ${copy.code} (${copy.status})`);
      saveState(state);
      return enrichCopy(state, copy);
    });
  }

  async deleteCopy(id: string, actor: SessionUser): Promise<void> {
    return withLock(() => {
      const state = loadState();
      const idx = state.copies.findIndex((c) => c.id === id);
      if (idx === -1) throw new DomainRuleError('COPY_NOT_FOUND', 'Ejemplar no encontrado.', 404);
      if (state.loans.some((l) => l.copyId === id)) {
        throw new DomainRuleError(
          'COPY_HAS_LOAN_HISTORY',
          'No se puede eliminar un ejemplar con historial de préstamos para conservar la trazabilidad.',
          409
        );
      }
      const [removed] = state.copies.splice(idx, 1);
      pushAudit(state, actor, 'COPY_DELETED', 'copies', id, `Ejemplar eliminado: ${removed?.code ?? id}`);
      saveState(state);
    });
  }

  // ==================== LECTORES ====================
  async listReaders(params?: { search?: string; status?: ReaderStatus }): Promise<Reader[]> {
    const state = loadState();
    const q = params?.search?.trim().toLowerCase() ?? '';
    return state.readers
      .filter((r) => {
        if (params?.status && r.status !== params.status) return false;
        if (
          q &&
          !r.fullName.toLowerCase().includes(q) &&
          !r.documentId.toLowerCase().includes(q) &&
          !r.email.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .map((r) => enrichReader(state, r))
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'es'));
  }

  async getReaderById(id: string): Promise<Reader | null> {
    const state = loadState();
    const reader = state.readers.find((r) => r.id === id);
    return reader ? enrichReader(state, reader) : null;
  }

  async getReaderHistory(id: string) {
    const state = loadState();
    const reader = state.readers.find((r) => r.id === id);
    if (!reader) throw new DomainRuleError('READER_NOT_FOUND', 'Lector no encontrado.', 404);
    return {
      reader: enrichReader(state, reader),
      loans: state.loans.filter((l) => l.readerId === id).map((l) => enrichLoan(state, l)),
      reservations: state.reservations.filter((r) => r.readerId === id).map((r) => enrichReservation(state, r)),
      fines: state.fines.filter((f) => f.readerId === id).map((f) => enrichFine(state, f)),
      payments: state.payments.filter((p) => p.readerId === id).map((p) => enrichPayment(state, p)),
      notifications: state.notifications.filter((n) => n.readerId === id),
    };
  }

  async createReader(input: CreateReaderInput, actor: SessionUser): Promise<Reader> {
    return withLock(() => {
      const state = loadState();
      const email = sanitizeText(input.email).toLowerCase();
      const documentId = sanitizeText(input.documentId);
      if (state.readers.some((r) => r.email.toLowerCase() === email)) {
        throw new DomainRuleError('DUPLICATE_EMAIL', `El correo ${email} ya está registrado para otro lector.`, 409);
      }
      if (state.readers.some((r) => r.documentId.toLowerCase() === documentId.toLowerCase())) {
        throw new DomainRuleError('DUPLICATE_DOCUMENT', `El documento ${documentId} ya está registrado.`, 409);
      }
      const now = new Date().toISOString();
      const reader: Reader = {
        id: shortId('rdr'),
        profileId: input.profileId ?? null,
        documentId,
        fullName: sanitizeText(input.fullName),
        email,
        phone: input.phone ? sanitizeText(input.phone) : null,
        address: input.address ? sanitizeText(input.address) : null,
        status: input.status,
        suspensionReason: input.status === 'SUSPENDIDO' ? sanitizeText(input.suspensionReason ?? 'Suspendido por administración') : null,
        registeredAt: now,
        createdAt: now,
        updatedAt: now,
      };
      state.readers.unshift(reader);
      pushAudit(state, actor, 'READER_CREATED', 'readers', reader.id, `Lector registrado: ${reader.fullName} (${documentId})`);
      saveState(state);
      return enrichReader(state, reader);
    });
  }

  async updateReader(id: string, input: Partial<CreateReaderInput>, actor: SessionUser): Promise<Reader> {
    return withLock(() => {
      const state = loadState();
      const reader = state.readers.find((r) => r.id === id);
      if (!reader) throw new DomainRuleError('READER_NOT_FOUND', 'Lector no encontrado.', 404);
      if (input.email) {
        const email = sanitizeText(input.email).toLowerCase();
        if (state.readers.some((r) => r.id !== id && r.email.toLowerCase() === email)) {
          throw new DomainRuleError('DUPLICATE_EMAIL', 'Ese correo electrónico ya pertenece a otro lector.', 409);
        }
        reader.email = email;
      }
      if (input.documentId) {
        const doc = sanitizeText(input.documentId);
        if (state.readers.some((r) => r.id !== id && r.documentId.toLowerCase() === doc.toLowerCase())) {
          throw new DomainRuleError('DUPLICATE_DOCUMENT', 'Ese documento de identidad ya pertenece a otro lector.', 409);
        }
        reader.documentId = doc;
      }
      if (input.fullName) reader.fullName = sanitizeText(input.fullName);
      if (input.phone !== undefined) reader.phone = input.phone ? sanitizeText(input.phone) : null;
      if (input.address !== undefined) reader.address = input.address ? sanitizeText(input.address) : null;
      if (input.status) {
        reader.status = input.status;
        reader.suspensionReason =
          input.status === 'SUSPENDIDO' ? sanitizeText(input.suspensionReason ?? 'Suspendido') : null;
      }
      reader.updatedAt = new Date().toISOString();
      pushAudit(state, actor, 'READER_UPDATED', 'readers', id, `Lector actualizado: ${reader.fullName}`);
      saveState(state);
      return enrichReader(state, reader);
    });
  }

  async setReaderStatus(
    id: string,
    status: ReaderStatus,
    suspensionReason: string | null,
    actor: SessionUser
  ): Promise<Reader> {
    return this.updateReader(id, { status, suspensionReason }, actor);
  }

  // ==================== CIRCULACIÓN ====================
  async listLoans(params?: { readerId?: string; status?: string; search?: string }): Promise<Loan[]> {
    const state = loadState();
    const q = params?.search?.trim().toLowerCase() ?? '';
    return state.loans
      .map((l) => enrichLoan(state, l))
      .filter((l) => {
        if (params?.readerId && l.readerId !== params.readerId) return false;
        if (params?.status && l.status !== params.status) return false;
        if (
          q &&
          !l.loanCode.toLowerCase().includes(q) &&
          !(l.readerName ?? '').toLowerCase().includes(q) &&
          !(l.bookTitle ?? '').toLowerCase().includes(q) &&
          !(l.copyCode ?? '').toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.loanDate.localeCompare(a.loanDate));
  }

  async createLoan(
    input: { readerId: string; copyId: string; conditionOnLoan: string; notes?: string | null },
    actor: SessionUser
  ): Promise<Loan> {
    return withLock(() => {
      const state = loadState();
      const reader = state.readers.find((r) => r.id === input.readerId);
      if (!reader) throw new DomainRuleError('READER_NOT_FOUND', 'El lector seleccionado no existe.', 404);

      const copy = state.copies.find((c) => c.id === input.copyId);
      if (!copy) throw new DomainRuleError('COPY_NOT_FOUND', 'El ejemplar seleccionado no existe.', 404);

      const activeLoansCount = state.loans.filter(
        (l) => l.readerId === reader.id && (l.status === 'ACTIVO' || l.status === 'ATRASADO')
      ).length;

      // Si el ejemplar está RESERVADO específicamente para este lector, permitir retiro
      const matchingReadyReservation = state.reservations.find(
        (r) =>
          r.readerId === reader.id &&
          r.bookId === copy.bookId &&
          r.status === 'DISPONIBLE_RETIRO' &&
          r.assignedCopyId === copy.id
      );

      assertLoanEligibility({
        readerStatus: reader.status,
        copyStatus: matchingReadyReservation ? 'DISPONIBLE' : copy.status,
        activeLoansCount,
        maxActiveLoans: state.settings.maxActiveLoansPerReader,
      });

      const now = new Date();
      const dueDate = calculateDueDate(now, state.settings.loanDurationDays);
      const loan: Loan = {
        id: shortId('ln'),
        loanCode: codeStamp('PR'),
        readerId: reader.id,
        staffProfileId: actor.id,
        copyId: copy.id,
        conditionOnLoan: sanitizeText(input.conditionOnLoan || 'Bueno'),
        conditionOnReturn: null,
        loanDate: now.toISOString(),
        dueDate: dueDate.toISOString(),
        returnedAt: null,
        status: 'ACTIVO',
        renewalCount: 0,
        notes: input.notes ? sanitizeText(input.notes) : null,
        renewals: [],
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };

      state.loans.unshift(loan);
      copy.status = 'PRESTADO';
      copy.updatedAt = now.toISOString();

      if (matchingReadyReservation) {
        matchingReadyReservation.status = 'COMPLETADA';
        matchingReadyReservation.completedAt = now.toISOString();
        matchingReadyReservation.updatedAt = now.toISOString();
      }

      pushAudit(
        state,
        actor,
        'LOAN_CREATED',
        'loans',
        loan.id,
        `Préstamo ${loan.loanCode} registrado para ${reader.fullName} (ejemplar ${copy.code})`,
        { copyId: copy.id, readerId: reader.id, dueDate: loan.dueDate }
      );
      saveState(state);
      return enrichLoan(state, loan);
    });
  }

  async returnLoan(
    loanId: string,
    input: { conditionOnReturn: string; notes?: string | null },
    actor: SessionUser
  ) {
    return withLock(() => {
      const state = loadState();
      const loan = state.loans.find((l) => l.id === loanId);
      if (!loan) throw new DomainRuleError('LOAN_NOT_FOUND', 'El préstamo indicado no existe.', 404);
      if (loan.status === 'DEVUELTO') {
        throw new DomainRuleError('LOAN_ALREADY_RETURNED', 'Este préstamo ya fue devuelto anteriormente.', 409);
      }

      const copy = state.copies.find((c) => c.id === loan.copyId);
      if (!copy) throw new DomainRuleError('COPY_NOT_FOUND', 'Ejemplar asociado no encontrado.', 404);

      const now = new Date();
      const nowIso = now.toISOString();
      const daysOverdue = calculateDaysOverdue(new Date(loan.dueDate), now);
      let createdFine: Fine | null = null;

      if (daysOverdue > 0) {
        const fineCents = calculateFineAmountCents(daysOverdue, state.settings.dailyFineRate);
        const fineAmount = centsToDecimal(fineCents);
        if (fineAmount > 0) {
          createdFine = {
            id: shortId('fn'),
            loanId: loan.id,
            readerId: loan.readerId,
            daysOverdue,
            dailyRate: state.settings.dailyFineRate,
            amount: fineAmount,
            paidAmount: 0,
            balance: fineAmount,
            status: 'PENDIENTE',
            reason: `Retraso de ${daysOverdue} día(s) en devolución del préstamo ${loan.loanCode}`,
            issuedAt: nowIso,
            paidAt: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          state.fines.unshift(createdFine);
          state.notifications.unshift({
            id: shortId('not'),
            readerId: loan.readerId,
            profileId: null,
            type: 'MULTA_GENERADA',
            title: 'Multa generada por devolución tardía',
            message: `Se registró una multa de $${fineAmount.toFixed(2)} por ${daysOverdue} día(s) de retraso (${loan.loanCode}).`,
            isRead: false,
            createdAt: nowIso,
          });
        }
      }

      loan.status = 'DEVUELTO';
      loan.returnedAt = nowIso;
      loan.conditionOnReturn = sanitizeText(input.conditionOnReturn || 'Bueno');
      if (input.notes) loan.notes = sanitizeText(input.notes);
      loan.updatedAt = nowIso;

      // Revisar cola de reservas pendientes por prioridad (FIFO)
      const nextReservation = state.reservations
        .filter((r) => r.bookId === copy.bookId && r.status === 'PENDIENTE')
        .sort((a, b) => (a.queuePosition ?? 999) - (b.queuePosition ?? 999) || a.reservedAt.localeCompare(b.reservedAt))[0];

      let assignedReservation: Reservation | null = null;
      if (nextReservation) {
        copy.status = 'RESERVADO';
        const expires = calculateDueDate(now, state.settings.reservationHoldDays);
        nextReservation.status = 'DISPONIBLE_RETIRO';
        nextReservation.assignedCopyId = copy.id;
        nextReservation.notifiedAt = nowIso;
        nextReservation.expiresAt = expires.toISOString();
        nextReservation.queuePosition = null;
        nextReservation.updatedAt = nowIso;

        // Reordenar cola restante del mismo libro
        state.reservations
          .filter((r) => r.bookId === copy.bookId && r.status === 'PENDIENTE')
          .sort((a, b) => a.reservedAt.localeCompare(b.reservedAt))
          .forEach((r, i) => {
            r.queuePosition = i + 1;
          });

        const book = state.books.find((b) => b.id === copy.bookId);
        state.notifications.unshift({
          id: shortId('not'),
          readerId: nextReservation.readerId,
          profileId: null,
          type: 'RESERVA_DISPONIBLE',
          title: 'Libro reservado disponible para retiro',
          message: `"${book?.title ?? 'Libro'}" (${copy.code}) está disponible para retiro hasta ${expires.toISOString().slice(0, 10)}.`,
          isRead: false,
          createdAt: nowIso,
        });
        assignedReservation = enrichReservation(state, nextReservation);
      } else {
        copy.status = 'DISPONIBLE';
      }
      copy.updatedAt = nowIso;

      pushAudit(
        state,
        actor,
        'LOAN_RETURNED',
        'loans',
        loan.id,
        `Devolución registrada para ${loan.loanCode} (${daysOverdue} días de retraso)`,
        { daysOverdue, fineId: createdFine?.id ?? null, assignedReservationId: assignedReservation?.id ?? null }
      );
      saveState(state);

      return {
        loan: enrichLoan(state, loan),
        daysOverdue,
        fine: createdFine ? enrichFine(state, createdFine) : null,
        assignedReservation,
      };
    });
  }

  async renewLoan(loanId: string, reason: string, actor: SessionUser): Promise<Loan> {
    return withLock(() => {
      const state = loadState();
      const loan = state.loans.find((l) => l.id === loanId);
      if (!loan) throw new DomainRuleError('LOAN_NOT_FOUND', 'El préstamo indicado no existe.', 404);

      const copy = state.copies.find((c) => c.id === loan.copyId);
      if (!copy) throw new DomainRuleError('COPY_NOT_FOUND', 'Ejemplar no encontrado.', 404);

      const hasCompetingReservations = state.reservations.some(
        (r) =>
          r.bookId === copy.bookId &&
          (r.status === 'PENDIENTE' || r.status === 'DISPONIBLE_RETIRO') &&
          r.readerId !== loan.readerId
      );

      const now = new Date();
      assertRenewalEligibility({
        loanStatus: loan.status,
        dueDate: new Date(loan.dueDate),
        now,
        renewalCount: loan.renewalCount,
        maxRenewals: state.settings.maxRenewalsPerLoan,
        hasCompetingReservations,
      });

      const previousDueDate = loan.dueDate;
      const nextDueDate = calculateDueDate(new Date(loan.dueDate), state.settings.renewalExtensionDays).toISOString();

      loan.renewals = loan.renewals ?? [];
      loan.renewals.push({
        id: shortId('rn'),
        loanId: loan.id,
        previousDueDate,
        newDueDate: nextDueDate,
        renewedBy: actor.id,
        reason: sanitizeText(reason),
        renewedAt: now.toISOString(),
      });
      loan.dueDate = nextDueDate;
      loan.renewalCount += 1;
      loan.updatedAt = now.toISOString();

      pushAudit(
        state,
        actor,
        'LOAN_RENEWED',
        'loans',
        loan.id,
        `Préstamo ${loan.loanCode} renovado hasta ${nextDueDate.slice(0, 10)}`,
        { previousDueDate, newDueDate: nextDueDate }
      );
      saveState(state);
      return enrichLoan(state, loan);
    });
  }

  // ==================== RESERVAS ====================
  async listReservations(params?: { readerId?: string; bookId?: string; status?: string }): Promise<Reservation[]> {
    const state = loadState();
    return state.reservations
      .filter((r) => {
        if (params?.readerId && r.readerId !== params.readerId) return false;
        if (params?.bookId && r.bookId !== params.bookId) return false;
        if (params?.status && r.status !== params.status) return false;
        return true;
      })
      .map((r) => enrichReservation(state, r))
      .sort((a, b) => b.reservedAt.localeCompare(a.reservedAt));
  }

  async createReservation(
    input: { readerId: string; bookId: string; notes?: string | null },
    actor: SessionUser
  ): Promise<Reservation> {
    return withLock(() => {
      const state = loadState();
      const reader = state.readers.find((r) => r.id === input.readerId);
      if (!reader) throw new DomainRuleError('READER_NOT_FOUND', 'Lector no encontrado.', 404);

      const book = state.books.find((b) => b.id === input.bookId);
      if (!book) throw new DomainRuleError('BOOK_NOT_FOUND', 'Libro no encontrado.', 404);

      const hasActiveReservationForBook = state.reservations.some(
        (r) =>
          r.readerId === reader.id &&
          r.bookId === book.id &&
          (r.status === 'PENDIENTE' || r.status === 'DISPONIBLE_RETIRO')
      );

      const bookCopyIds = new Set(state.copies.filter((c) => c.bookId === book.id).map((c) => c.id));
      const hasActiveLoanForBook = state.loans.some(
        (l) =>
          l.readerId === reader.id &&
          (l.status === 'ACTIVO' || l.status === 'ATRASADO') &&
          bookCopyIds.has(l.copyId)
      );

      assertReservationEligibility({
        readerStatus: reader.status,
        hasActiveReservationForBook,
        hasActiveLoanForBook,
      });

      const now = new Date();
      const nowIso = now.toISOString();
      const availableCopy = state.copies.find((c) => c.bookId === book.id && c.status === 'DISPONIBLE');

      let reservation: Reservation;
      if (availableCopy) {
        const expires = calculateDueDate(now, state.settings.reservationHoldDays);
        availableCopy.status = 'RESERVADO';
        availableCopy.updatedAt = nowIso;
        reservation = {
          id: shortId('res'),
          reservationCode: codeStamp('RES'),
          readerId: reader.id,
          bookId: book.id,
          assignedCopyId: availableCopy.id,
          status: 'DISPONIBLE_RETIRO',
          queuePosition: null,
          reservedAt: nowIso,
          expiresAt: expires.toISOString(),
          notifiedAt: nowIso,
          completedAt: null,
          cancelledAt: null,
          notes: input.notes ? sanitizeText(input.notes) : null,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        state.notifications.unshift({
          id: shortId('not'),
          readerId: reader.id,
          profileId: reader.profileId,
          type: 'RESERVA_DISPONIBLE',
          title: 'Reserva confirmada — disponible para retiro',
          message: `Tu ejemplar ${availableCopy.code} de "${book.title}" está apartado hasta ${expires.toISOString().slice(0, 10)}.`,
          isRead: false,
          createdAt: nowIso,
        });
      } else {
        const activeQueueCount = state.reservations.filter(
          (r) => r.bookId === book.id && r.status === 'PENDIENTE'
        ).length;
        reservation = {
          id: shortId('res'),
          reservationCode: codeStamp('RES'),
          readerId: reader.id,
          bookId: book.id,
          assignedCopyId: null,
          status: 'PENDIENTE',
          queuePosition: activeQueueCount + 1,
          reservedAt: nowIso,
          expiresAt: null,
          notifiedAt: null,
          completedAt: null,
          cancelledAt: null,
          notes: input.notes ? sanitizeText(input.notes) : null,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      }

      state.reservations.unshift(reservation);
      pushAudit(
        state,
        actor,
        'RESERVATION_CREATED',
        'reservations',
        reservation.id,
        `Reserva ${reservation.reservationCode} creada para "${book.title}" (${reservation.status})`
      );
      saveState(state);
      return enrichReservation(state, reservation);
    });
  }

  async cancelReservation(reservationId: string, actor: SessionUser): Promise<Reservation> {
    return withLock(() => {
      const state = loadState();
      const reservation = state.reservations.find((r) => r.id === reservationId);
      if (!reservation) throw new DomainRuleError('RESERVATION_NOT_FOUND', 'Reserva no encontrada.', 404);
      if (reservation.status === 'CANCELADA' || reservation.status === 'COMPLETADA') {
        throw new DomainRuleError('RESERVATION_FINALIZED', 'La reserva ya no puede cancelarse.', 409);
      }

      const nowIso = new Date().toISOString();
      const releasedCopyId = reservation.assignedCopyId;
      reservation.status = 'CANCELADA';
      reservation.cancelledAt = nowIso;
      reservation.queuePosition = null;
      reservation.assignedCopyId = null;
      reservation.updatedAt = nowIso;

      // Si tenía ejemplar asignado, pasarlo al siguiente en cola o dejarlo disponible
      if (releasedCopyId) {
        const copy = state.copies.find((c) => c.id === releasedCopyId);
        if (copy && copy.status === 'RESERVADO') {
          const nextInQueue = state.reservations
            .filter((r) => r.bookId === reservation.bookId && r.status === 'PENDIENTE')
            .sort((a, b) => (a.queuePosition ?? 999) - (b.queuePosition ?? 999))[0];
          if (nextInQueue) {
            const expires = calculateDueDate(new Date(), state.settings.reservationHoldDays);
            nextInQueue.status = 'DISPONIBLE_RETIRO';
            nextInQueue.assignedCopyId = copy.id;
            nextInQueue.queuePosition = null;
            nextInQueue.notifiedAt = nowIso;
            nextInQueue.expiresAt = expires.toISOString();
            nextInQueue.updatedAt = nowIso;
          } else {
            copy.status = 'DISPONIBLE';
            copy.updatedAt = nowIso;
          }
        }
      }

      // Reordenar posiciones de cola restante
      state.reservations
        .filter((r) => r.bookId === reservation.bookId && r.status === 'PENDIENTE')
        .sort((a, b) => a.reservedAt.localeCompare(b.reservedAt))
        .forEach((r, idx) => {
          r.queuePosition = idx + 1;
        });

      pushAudit(state, actor, 'RESERVATION_CANCELLED', 'reservations', reservation.id, `Reserva ${reservation.reservationCode} cancelada`);
      saveState(state);
      return enrichReservation(state, reservation);
    });
  }

  // ==================== MULTAS Y PAGOS ====================
  async listFines(params?: { readerId?: string; status?: string }): Promise<Fine[]> {
    const state = loadState();
    return state.fines
      .filter((f) => {
        if (params?.readerId && f.readerId !== params.readerId) return false;
        if (params?.status && f.status !== params.status) return false;
        return true;
      })
      .map((f) => enrichFine(state, f))
      .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
  }

  async listPayments(params?: { readerId?: string; fineId?: string }): Promise<Payment[]> {
    const state = loadState();
    return state.payments
      .filter((p) => {
        if (params?.readerId && p.readerId !== params.readerId) return false;
        if (params?.fineId && p.fineId !== params.fineId) return false;
        return true;
      })
      .map((p) => enrichPayment(state, p))
      .sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  }

  async recordFinePayment(
    fineId: string,
    input: { amount: number; paymentMethod: PaymentMethod; referenceNote?: string | null },
    actor: SessionUser
  ) {
    return withLock(() => {
      const state = loadState();
      const fine = state.fines.find((f) => f.id === fineId);
      if (!fine) throw new DomainRuleError('FINE_NOT_FOUND', 'Multa no encontrada.', 404);

      const calc = validateFinePayment({
        fineStatus: fine.status,
        fineAmount: fine.amount,
        paidAmount: fine.paidAmount,
        paymentAmount: input.amount,
      });

      const nowIso = new Date().toISOString();
      const payment: Payment = {
        id: shortId('pay'),
        receiptNumber: codeStamp('COMP'),
        fineId: fine.id,
        readerId: fine.readerId,
        recordedBy: actor.id,
        recordedByName: actor.fullName,
        amount: centsToDecimal(decimalToCents(input.amount)),
        paymentMethod: input.paymentMethod,
        referenceNote: input.referenceNote ? sanitizeText(input.referenceNote) : null,
        paidAt: nowIso,
        createdAt: nowIso,
      };

      state.payments.unshift(payment);
      fine.paidAmount = calc.newPaidAmount;
      fine.balance = calc.remainingBalance;
      fine.status = calc.newStatus;
      if (calc.newStatus === 'PAGADA') fine.paidAt = nowIso;
      fine.updatedAt = nowIso;

      pushAudit(
        state,
        actor,
        'FINE_PAYMENT_RECORDED',
        'payments',
        payment.id,
        `Pago administrativo ${payment.receiptNumber} por $${payment.amount.toFixed(2)} (${payment.paymentMethod})`,
        { fineId: fine.id, remainingBalance: calc.remainingBalance }
      );
      saveState(state);

      return {
        payment: enrichPayment(state, payment),
        fine: enrichFine(state, fine),
      };
    });
  }

  // ==================== NOTIFICACIONES ====================
  async listNotifications(readerId: string): Promise<Notification[]> {
    const state = loadState();
    return state.notifications
      .filter((n) => n.readerId === readerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async markNotificationRead(notificationId: string, readerId: string): Promise<void> {
    return withLock(() => {
      const state = loadState();
      const item = state.notifications.find((n) => n.id === notificationId && n.readerId === readerId);
      if (item) {
        item.isRead = true;
        saveState(state);
      }
    });
  }

  // ==================== DASHBOARD Y REPORTES ====================
  async getDashboardMetrics(): Promise<DashboardMetrics> {
    const state = loadState();
    const enrichedLoans = state.loans.map((l) => enrichLoan(state, l));

    const pendingFines = state.fines.filter((f) => f.status === 'PENDIENTE' || f.status === 'PARCIAL');
    const pendingFinesCents = pendingFines.reduce(
      (acc, f) => acc + (decimalToCents(f.amount) - decimalToCents(f.paidAmount)),
      0
    );

    const kpis = {
      totalTitles: state.books.length,
      totalCopies: state.copies.length,
      availableCopies: state.copies.filter((c) => c.status === 'DISPONIBLE').length,
      loanedCopies: state.copies.filter((c) => c.status === 'PRESTADO').length,
      activeReaders: state.readers.filter((r) => r.status === 'ACTIVO').length,
      currentLoans: enrichedLoans.filter((l) => l.status === 'ACTIVO' || l.status === 'ATRASADO').length,
      overdueLoans: enrichedLoans.filter((l) => l.status === 'ATRASADO').length,
      pendingReservations: state.reservations.filter((r) => r.status === 'PENDIENTE' || r.status === 'DISPONIBLE_RETIRO').length,
      pendingFinesCount: pendingFines.length,
      pendingFinesAmount: centsToDecimal(pendingFinesCents),
    };

    // Préstamos y devoluciones por mes (últimos 6 meses)
    const monthsMap = new Map<string, { month: string; prestamos: number; devoluciones: number }>();
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('es-ES', { month: 'short', year: '2-digit', timeZone: 'UTC' });
      monthsMap.set(key, { month: label, prestamos: 0, devoluciones: 0 });
    }
    for (const loan of enrichedLoans) {
      const loanKey = loan.loanDate.slice(0, 7);
      const entry = monthsMap.get(loanKey);
      if (entry) entry.prestamos += 1;
      if (loan.returnedAt) {
        const retKey = loan.returnedAt.slice(0, 7);
        const retEntry = monthsMap.get(retKey);
        if (retEntry) retEntry.devoluciones += 1;
      }
    }

    // Categorías más consultadas (por préstamos + reservas)
    const categoryCounts = new Map<string, number>();
    for (const loan of enrichedLoans) {
      const copy = state.copies.find((c) => c.id === loan.copyId);
      const book = copy ? state.books.find((b) => b.id === copy.bookId) : undefined;
      const cat = book ? state.categories.find((c) => c.id === book.categoryId) : undefined;
      if (cat) categoryCounts.set(cat.name, (categoryCounts.get(cat.name) ?? 0) + 1);
    }
    for (const res of state.reservations) {
      const book = state.books.find((b) => b.id === res.bookId);
      const cat = book ? state.categories.find((c) => c.id === book.categoryId) : undefined;
      if (cat) categoryCounts.set(cat.name, (categoryCounts.get(cat.name) ?? 0) + 1);
    }
    const topCategories = Array.from(categoryCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    // Libros más prestados
    const bookLoanCounts = new Map<string, number>();
    for (const loan of enrichedLoans) {
      const title = loan.bookTitle ?? 'Desconocido';
      bookLoanCounts.set(title, (bookLoanCounts.get(title) ?? 0) + 1);
    }
    const topBooks = Array.from(bookLoanCounts.entries())
      .map(([title, loans]) => ({ title: title.length > 26 ? `${title.slice(0, 25)}…` : title, loans }))
      .sort((a, b) => b.loans - a.loans)
      .slice(0, 6);

    // Evolución de lectores (últimos 6 meses acumulado)
    const readerGrowth = Array.from(monthsMap.keys()).map((monthKey) => {
      const label = monthsMap.get(monthKey)?.month ?? monthKey;
      const count = state.readers.filter((r) => r.registeredAt.slice(0, 7) <= monthKey).length;
      return { month: label, lectores: count };
    });

    // Devoluciones a tiempo vs atrasadas
    const returned = enrichedLoans.filter((l) => l.status === 'DEVUELTO' && l.returnedAt);
    let onTime = 0;
    let late = 0;
    for (const l of returned) {
      if (new Date(l.returnedAt!).getTime() <= new Date(l.dueDate).getTime()) onTime += 1;
      else late += 1;
    }
    const returnPunctuality = [
      { name: 'A tiempo', value: onTime },
      { name: 'Con retraso', value: late },
    ];

    return {
      kpis,
      loansByMonth: Array.from(monthsMap.values()),
      topCategories,
      topBooks,
      readerGrowth,
      returnPunctuality,
    };
  }

  async getReportData(
    type: 'inventory' | 'loans' | 'returns' | 'readers' | 'fines' | 'reservations',
    filter: ReportFilter
  ): Promise<Array<Record<string, string | number>>> {
    const state = loadState();
    switch (type) {
      case 'inventory':
        return state.copies
          .filter((c) => inDateRange(c.acquisitionDate, filter))
          .map((c) => {
            const copy = enrichCopy(state, c);
            return {
              Codigo: copy.code,
              ISBN: copy.bookIsbn ?? '',
              Titulo: copy.bookTitle ?? '',
              Estado: copy.status,
              Ubicacion: copy.location,
              Adquisicion: copy.acquisitionDate,
            };
          });
      case 'loans':
        return state.loans
          .filter((l) => inDateRange(l.loanDate, filter))
          .map((l) => {
            const loan = enrichLoan(state, l);
            return {
              Codigo: loan.loanCode,
              Lector: loan.readerName ?? '',
              Documento: loan.readerDocumentId ?? '',
              Libro: loan.bookTitle ?? '',
              Ejemplar: loan.copyCode ?? '',
              FechaPrestamo: loan.loanDate.slice(0, 10),
              Vencimiento: loan.dueDate.slice(0, 10),
              Estado: loan.status,
              Renovaciones: loan.renewalCount,
            };
          });
      case 'returns':
        return state.loans
          .filter((l) => l.status === 'DEVUELTO' && l.returnedAt && inDateRange(l.returnedAt, filter))
          .map((l) => {
            const loan = enrichLoan(state, l);
            const lateDays = calculateDaysOverdue(new Date(loan.dueDate), new Date(loan.returnedAt!));
            return {
              Codigo: loan.loanCode,
              Lector: loan.readerName ?? '',
              Libro: loan.bookTitle ?? '',
              Vencimiento: loan.dueDate.slice(0, 10),
              Devolucion: loan.returnedAt!.slice(0, 10),
              DiasRetraso: lateDays,
              Condicion: loan.conditionOnReturn ?? 'Bueno',
            };
          });
      case 'readers':
        return state.readers
          .filter((r) => inDateRange(r.registeredAt, filter))
          .map((r) => {
            const reader = enrichReader(state, r);
            return {
              Documento: reader.documentId,
              Nombre: reader.fullName,
              Correo: reader.email,
              Telefono: reader.phone ?? '',
              Estado: reader.status,
              PrestamosActivos: reader.activeLoansCount ?? 0,
              MultasPendientesUSD: Number((reader.pendingFinesTotal ?? 0).toFixed(2)),
              Registro: reader.registeredAt.slice(0, 10),
            };
          });
      case 'fines':
        return state.fines
          .filter((f) => inDateRange(f.issuedAt, filter))
          .map((f) => {
            const fine = enrichFine(state, f);
            return {
              Prestamo: fine.loanCode ?? '',
              Lector: fine.readerName ?? '',
              DiasRetraso: fine.daysOverdue,
              MontoUSD: fine.amount,
              PagadoUSD: fine.paidAmount,
              SaldoUSD: fine.balance,
              Estado: fine.status,
              FechaEmision: fine.issuedAt.slice(0, 10),
            };
          });
      case 'reservations':
        return state.reservations
          .filter((r) => inDateRange(r.reservedAt, filter))
          .map((r) => {
            const res = enrichReservation(state, r);
            return {
              Codigo: res.reservationCode,
              Lector: res.readerName ?? '',
              Libro: res.bookTitle ?? '',
              Estado: res.status,
              PosicionCola: res.queuePosition ?? 0,
              FechaReserva: res.reservedAt.slice(0, 10),
              VencimientoRetiro: res.expiresAt ? res.expiresAt.slice(0, 10) : '-',
            };
          });
    }
  }

  async listAuditLogs(limit = 100): Promise<AuditLog[]> {
    const state = loadState();
    return state.auditLogs.slice(0, limit);
  }

  async getSettings(): Promise<SystemSettings> {
    return loadState().settings;
  }

  async updateSettings(settings: SystemSettings, actor: SessionUser): Promise<SystemSettings> {
    return withLock(() => {
      const state = loadState();
      state.settings = {
        ...settings,
        libraryName: sanitizeText(settings.libraryName),
      };
      pushAudit(state, actor, 'SETTINGS_UPDATED', 'system_settings', null, 'Parámetros globales del sistema actualizados', {
        settings: state.settings,
      });
      saveState(state);
      return state.settings;
    });
  }
}
