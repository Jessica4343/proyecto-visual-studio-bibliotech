import { createSupabaseServerClient } from '@/lib/supabase/server';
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
  calculateDaysOverdue,
  centsToDecimal,
  decimalToCents,
  DomainRuleError,
  sanitizeText,
  slugify,
} from '@/domain/rules';

function mapPgError(error: { code?: string; message: string }): never {
  if (error.code === '23505') {
    throw new DomainRuleError('DUPLICATE_RECORD', 'Ya existe un registro con ese identificador único.', 409);
  }
  if (error.code === '23503') {
    throw new DomainRuleError('DEPENDENCY_CONFLICT', 'No se puede completar la operación porque existen registros relacionados.', 409);
  }
  throw new DomainRuleError('DATABASE_ERROR', error.message, 400);
}

export class SupabaseRepository implements IBiblioRepository {
  async listCategories(): Promise<Category[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from('categories').select('*').order('name');
    if (error) mapPgError(error);
    return (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  async createCategory(input: { name: string; description?: string | null }, actor: SessionUser): Promise<Category> {
    const supabase = await createSupabaseServerClient();
    const name = sanitizeText(input.name);
    const { data, error } = await supabase
      .from('categories')
      .insert({ name, slug: slugify(name), description: input.description ? sanitizeText(input.description) : null })
      .select()
      .single();
    if (error) mapPgError(error);
    await supabase.from('audit_logs').insert({
      actor_profile_id: actor.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: 'CATEGORY_CREATED',
      entity_type: 'categories',
      entity_id: data.id,
      summary: `Categoría creada: ${name}`,
    });
    return { id: data.id, name: data.name, slug: data.slug, description: data.description, createdAt: data.created_at, updatedAt: data.updated_at };
  }

  async updateCategory(id: string, input: { name: string; description?: string | null }, actor: SessionUser): Promise<Category> {
    const supabase = await createSupabaseServerClient();
    const name = sanitizeText(input.name);
    const { data, error } = await supabase
      .from('categories')
      .update({ name, slug: slugify(name), description: input.description ? sanitizeText(input.description) : null })
      .eq('id', id)
      .select()
      .single();
    if (error) mapPgError(error);
    await supabase.from('audit_logs').insert({
      actor_profile_id: actor.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: 'CATEGORY_UPDATED',
      entity_type: 'categories',
      entity_id: id,
      summary: `Categoría actualizada: ${name}`,
    });
    return { id: data.id, name: data.name, slug: data.slug, description: data.description, createdAt: data.created_at, updatedAt: data.updated_at };
  }

  async deleteCategory(id: string, actor: SessionUser): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) mapPgError(error);
    await supabase.from('audit_logs').insert({
      actor_profile_id: actor.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: 'CATEGORY_DELETED',
      entity_type: 'categories',
      entity_id: id,
      summary: `Categoría eliminada (${id})`,
    });
  }

  async listAuthors(search?: string): Promise<Author[]> {
    const supabase = await createSupabaseServerClient();
    let query = supabase.from('authors').select('*').order('full_name');
    if (search?.trim()) {
      query = query.ilike('full_name', `%${search.trim()}%`);
    }
    const { data, error } = await query;
    if (error) mapPgError(error);
    return (data ?? []).map((row) => ({
      id: row.id,
      fullName: row.full_name,
      nationality: row.nationality,
      birthYear: row.birth_year,
      biography: row.biography,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  async createAuthor(
    input: { fullName: string; nationality?: string | null; birthYear?: number | null; biography?: string | null },
    actor: SessionUser
  ): Promise<Author> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('authors')
      .insert({
        full_name: sanitizeText(input.fullName),
        nationality: input.nationality ? sanitizeText(input.nationality) : null,
        birth_year: input.birthYear ?? null,
        biography: input.biography ? sanitizeText(input.biography) : null,
      })
      .select()
      .single();
    if (error) mapPgError(error);
    await supabase.from('audit_logs').insert({
      actor_profile_id: actor.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: 'AUTHOR_CREATED',
      entity_type: 'authors',
      entity_id: data.id,
      summary: `Autor creado: ${data.full_name}`,
    });
    return {
      id: data.id,
      fullName: data.full_name,
      nationality: data.nationality,
      birthYear: data.birth_year,
      biography: data.biography,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  async updateAuthor(
    id: string,
    input: { fullName: string; nationality?: string | null; birthYear?: number | null; biography?: string | null },
    actor: SessionUser
  ): Promise<Author> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('authors')
      .update({
        full_name: sanitizeText(input.fullName),
        nationality: input.nationality ? sanitizeText(input.nationality) : null,
        birth_year: input.birthYear ?? null,
        biography: input.biography ? sanitizeText(input.biography) : null,
      })
      .eq('id', id)
      .select()
      .single();
    if (error) mapPgError(error);
    await supabase.from('audit_logs').insert({
      actor_profile_id: actor.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: 'AUTHOR_UPDATED',
      entity_type: 'authors',
      entity_id: id,
      summary: `Autor actualizado: ${data.full_name}`,
    });
    return {
      id: data.id,
      fullName: data.full_name,
      nationality: data.nationality,
      birthYear: data.birth_year,
      biography: data.biography,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  async deleteAuthor(id: string, actor: SessionUser): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from('authors').delete().eq('id', id);
    if (error) mapPgError(error);
    await supabase.from('audit_logs').insert({
      actor_profile_id: actor.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: 'AUTHOR_DELETED',
      entity_type: 'authors',
      entity_id: id,
      summary: `Autor eliminado (${id})`,
    });
  }

  async listBooks(params: BookListParams): Promise<PaginatedResult<Book>> {
    const supabase = await createSupabaseServerClient();
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 12));

    let query = supabase
      .from('books')
      .select('*, categories(name), book_authors(author_id, authors(full_name)), copies(id, status)');

    if (params.categoryId) query = query.eq('category_id', params.categoryId);
    if (params.search?.trim()) {
      const q = params.search.trim();
      query = query.or(`title.ilike.%${q}%,isbn.ilike.%${q}%,publisher.ilike.%${q}%`);
    }

    const orderCol = params.sortBy === 'publicationYear' ? 'publication_year' : params.sortBy === 'createdAt' ? 'created_at' : 'title';
    query = query.order(orderCol, { ascending: (params.sortDir ?? 'asc') === 'asc' });

    const { data, error } = await query;
    if (error) mapPgError(error);

    let items: Book[] = (data ?? []).map((row) => {
      const relAuthors = (row.book_authors as Array<{ author_id: string; authors?: { full_name: string } | null }> | null) ?? [];
      const relCopies = (row.copies as Array<{ id: string; status: CopyStatus }> | null) ?? [];
      return {
        id: row.id,
        isbn: row.isbn,
        title: row.title,
        subtitle: row.subtitle,
        categoryId: row.category_id,
        categoryName: (row.categories as { name?: string } | null)?.name ?? 'Sin categoría',
        authorIds: relAuthors.map((a) => a.author_id),
        authorNames: relAuthors.map((a) => a.authors?.full_name ?? '').filter(Boolean),
        publisher: row.publisher,
        publicationYear: row.publication_year,
        language: row.language,
        pages: row.pages,
        edition: row.edition,
        description: row.description,
        coverUrl: row.cover_url,
        totalCopies: relCopies.length,
        availableCopies: relCopies.filter((c) => c.status === 'DISPONIBLE').length,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });

    if (params.authorId) items = items.filter((b) => b.authorIds.includes(params.authorId!));
    if (params.availableOnly) items = items.filter((b) => (b.availableCopies ?? 0) > 0);

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const start = (page - 1) * pageSize;

    return { items: items.slice(start, start + pageSize), total, page, pageSize, totalPages };
  }

  async getBookById(id: string): Promise<Book | null> {
    const list = await this.listBooks({ page: 1, pageSize: 100 });
    return list.items.find((b) => b.id === id) ?? null;
  }

  async createBook(input: CreateBookInput, actor: SessionUser): Promise<Book> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('books')
      .insert({
        isbn: sanitizeText(input.isbn),
        title: sanitizeText(input.title),
        subtitle: input.subtitle ? sanitizeText(input.subtitle) : null,
        category_id: input.categoryId,
        publisher: sanitizeText(input.publisher),
        publication_year: input.publicationYear,
        language: sanitizeText(input.language),
        pages: input.pages ?? null,
        edition: input.edition ? sanitizeText(input.edition) : null,
        description: sanitizeText(input.description),
        cover_url: input.coverUrl ?? null,
      })
      .select()
      .single();
    if (error) mapPgError(error);

    const pivots = Array.from(new Set(input.authorIds)).map((aid, idx) => ({
      book_id: data.id,
      author_id: aid,
      author_order: idx + 1,
    }));
    if (pivots.length > 0) {
      const { error: pivotErr } = await supabase.from('book_authors').insert(pivots);
      if (pivotErr) mapPgError(pivotErr);
    }

    await supabase.from('audit_logs').insert({
      actor_profile_id: actor.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: 'BOOK_CREATED',
      entity_type: 'books',
      entity_id: data.id,
      summary: `Libro creado: ${data.title}`,
    });

    return (await this.getBookById(data.id))!;
  }

  async updateBook(id: string, input: CreateBookInput, actor: SessionUser): Promise<Book> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from('books')
      .update({
        isbn: sanitizeText(input.isbn),
        title: sanitizeText(input.title),
        subtitle: input.subtitle ? sanitizeText(input.subtitle) : null,
        category_id: input.categoryId,
        publisher: sanitizeText(input.publisher),
        publication_year: input.publicationYear,
        language: sanitizeText(input.language),
        pages: input.pages ?? null,
        edition: input.edition ? sanitizeText(input.edition) : null,
        description: sanitizeText(input.description),
        cover_url: input.coverUrl ?? null,
      })
      .eq('id', id);
    if (error) mapPgError(error);

    await supabase.from('book_authors').delete().eq('book_id', id);
    const pivots = Array.from(new Set(input.authorIds)).map((aid, idx) => ({
      book_id: id,
      author_id: aid,
      author_order: idx + 1,
    }));
    if (pivots.length > 0) {
      const { error: pivotErr } = await supabase.from('book_authors').insert(pivots);
      if (pivotErr) mapPgError(pivotErr);
    }

    await supabase.from('audit_logs').insert({
      actor_profile_id: actor.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: 'BOOK_UPDATED',
      entity_type: 'books',
      entity_id: id,
      summary: `Libro actualizado: ${input.title}`,
    });

    return (await this.getBookById(id))!;
  }

  async deleteBook(id: string, actor: SessionUser): Promise<void> {
    const supabase = await createSupabaseServerClient();
    await supabase.from('book_authors').delete().eq('book_id', id);
    const { error } = await supabase.from('books').delete().eq('id', id);
    if (error) mapPgError(error);
    await supabase.from('audit_logs').insert({
      actor_profile_id: actor.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: 'BOOK_DELETED',
      entity_type: 'books',
      entity_id: id,
      summary: `Libro eliminado (${id})`,
    });
  }

  async listCopies(params?: { bookId?: string; status?: CopyStatus; search?: string }): Promise<Copy[]> {
    const supabase = await createSupabaseServerClient();
    let query = supabase.from('copies').select('*, books(title, isbn)').order('code');
    if (params?.bookId) query = query.eq('book_id', params.bookId);
    if (params?.status) query = query.eq('status', params.status);
    const { data, error } = await query;
    if (error) mapPgError(error);

    const q = params?.search?.trim().toLowerCase() ?? '';
    return (data ?? [])
      .map((row) => ({
        id: row.id,
        bookId: row.book_id,
        bookTitle: (row.books as { title?: string } | null)?.title ?? '',
        bookIsbn: (row.books as { isbn?: string } | null)?.isbn ?? '',
        code: row.code,
        status: row.status as CopyStatus,
        location: row.location,
        acquisitionDate: row.acquisition_date,
        notes: row.notes,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }))
      .filter((c) => !q || c.code.toLowerCase().includes(q) || (c.bookTitle ?? '').toLowerCase().includes(q));
  }

  async createCopy(input: CreateCopyInput, actor: SessionUser): Promise<Copy> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('copies')
      .insert({
        book_id: input.bookId,
        code: sanitizeText(input.code).toUpperCase(),
        status: input.status,
        location: sanitizeText(input.location),
        acquisition_date: input.acquisitionDate,
        notes: input.notes ? sanitizeText(input.notes) : null,
      })
      .select('*, books(title, isbn)')
      .single();
    if (error) mapPgError(error);
    await supabase.from('audit_logs').insert({
      actor_profile_id: actor.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: 'COPY_CREATED',
      entity_type: 'copies',
      entity_id: data.id,
      summary: `Ejemplar creado: ${data.code}`,
    });
    return {
      id: data.id,
      bookId: data.book_id,
      bookTitle: (data.books as { title?: string } | null)?.title ?? '',
      bookIsbn: (data.books as { isbn?: string } | null)?.isbn ?? '',
      code: data.code,
      status: data.status as CopyStatus,
      location: data.location,
      acquisitionDate: data.acquisition_date,
      notes: data.notes,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  async updateCopy(id: string, input: Partial<CreateCopyInput>, actor: SessionUser): Promise<Copy> {
    const supabase = await createSupabaseServerClient();
    const payload: Record<string, unknown> = {};
    if (input.code) payload.code = sanitizeText(input.code).toUpperCase();
    if (input.status) payload.status = input.status;
    if (input.location) payload.location = sanitizeText(input.location);
    if (input.acquisitionDate) payload.acquisition_date = input.acquisitionDate;
    if (input.notes !== undefined) payload.notes = input.notes ? sanitizeText(input.notes) : null;
    const { data, error } = await supabase.from('copies').update(payload).eq('id', id).select('*, books(title, isbn)').single();
    if (error) mapPgError(error);
    await supabase.from('audit_logs').insert({
      actor_profile_id: actor.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: 'COPY_UPDATED',
      entity_type: 'copies',
      entity_id: id,
      summary: `Ejemplar actualizado: ${data.code}`,
    });
    return {
      id: data.id,
      bookId: data.book_id,
      bookTitle: (data.books as { title?: string } | null)?.title ?? '',
      bookIsbn: (data.books as { isbn?: string } | null)?.isbn ?? '',
      code: data.code,
      status: data.status as CopyStatus,
      location: data.location,
      acquisitionDate: data.acquisition_date,
      notes: data.notes,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  async deleteCopy(id: string, actor: SessionUser): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from('copies').delete().eq('id', id);
    if (error) mapPgError(error);
    await supabase.from('audit_logs').insert({
      actor_profile_id: actor.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: 'COPY_DELETED',
      entity_type: 'copies',
      entity_id: id,
      summary: `Ejemplar eliminado (${id})`,
    });
  }

  async listReaders(params?: { search?: string; status?: ReaderStatus }): Promise<Reader[]> {
    const supabase = await createSupabaseServerClient();
    let query = supabase.from('readers').select('*').order('full_name');
    if (params?.status) query = query.eq('status', params.status);
    if (params?.search?.trim()) {
      const q = params.search.trim();
      query = query.or(`full_name.ilike.%${q}%,document_id.ilike.%${q}%,email.ilike.%${q}%`);
    }
    const { data, error } = await query;
    if (error) mapPgError(error);
    return (data ?? []).map((r) => ({
      id: r.id,
      profileId: r.profile_id,
      documentId: r.document_id,
      fullName: r.full_name,
      email: r.email,
      phone: r.phone,
      address: r.address,
      status: r.status as ReaderStatus,
      suspensionReason: r.suspension_reason,
      registeredAt: r.registered_at,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  async getReaderById(id: string): Promise<Reader | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from('readers').select('*').eq('id', id).maybeSingle();
    if (error) mapPgError(error);
    if (!data) return null;
    return {
      id: data.id,
      profileId: data.profile_id,
      documentId: data.document_id,
      fullName: data.full_name,
      email: data.email,
      phone: data.phone,
      address: data.address,
      status: data.status as ReaderStatus,
      suspensionReason: data.suspension_reason,
      registeredAt: data.registered_at,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  async getReaderHistory(id: string) {
    const reader = await this.getReaderById(id);
    if (!reader) throw new DomainRuleError('READER_NOT_FOUND', 'Lector no encontrado.', 404);
    const [loans, reservations, fines, payments, notifications] = await Promise.all([
      this.listLoans({ readerId: id }),
      this.listReservations({ readerId: id }),
      this.listFines({ readerId: id }),
      this.listPayments({ readerId: id }),
      this.listNotifications(id),
    ]);
    return { reader, loans, reservations, fines, payments, notifications };
  }

  async createReader(input: CreateReaderInput, actor: SessionUser): Promise<Reader> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('readers')
      .insert({
        profile_id: input.profileId ?? null,
        document_id: sanitizeText(input.documentId),
        full_name: sanitizeText(input.fullName),
        email: sanitizeText(input.email).toLowerCase(),
        phone: input.phone ? sanitizeText(input.phone) : null,
        address: input.address ? sanitizeText(input.address) : null,
        status: input.status,
        suspension_reason: input.suspensionReason ?? null,
      })
      .select()
      .single();
    if (error) mapPgError(error);
    await supabase.from('audit_logs').insert({
      actor_profile_id: actor.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: 'READER_CREATED',
      entity_type: 'readers',
      entity_id: data.id,
      summary: `Lector registrado: ${data.full_name}`,
    });
    return (await this.getReaderById(data.id))!;
  }

  async updateReader(id: string, input: Partial<CreateReaderInput>, actor: SessionUser): Promise<Reader> {
    const supabase = await createSupabaseServerClient();
    const payload: Record<string, unknown> = {};
    if (input.documentId) payload.document_id = sanitizeText(input.documentId);
    if (input.fullName) payload.full_name = sanitizeText(input.fullName);
    if (input.email) payload.email = sanitizeText(input.email).toLowerCase();
    if (input.phone !== undefined) payload.phone = input.phone ? sanitizeText(input.phone) : null;
    if (input.address !== undefined) payload.address = input.address ? sanitizeText(input.address) : null;
    if (input.status) payload.status = input.status;
    if (input.suspensionReason !== undefined) payload.suspension_reason = input.suspensionReason;
    const { error } = await supabase.from('readers').update(payload).eq('id', id);
    if (error) mapPgError(error);
    await supabase.from('audit_logs').insert({
      actor_profile_id: actor.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: 'READER_UPDATED',
      entity_type: 'readers',
      entity_id: id,
      summary: `Lector actualizado (${id})`,
    });
    return (await this.getReaderById(id))!;
  }

  async setReaderStatus(id: string, status: ReaderStatus, suspensionReason: string | null, actor: SessionUser): Promise<Reader> {
    return this.updateReader(id, { status, suspensionReason }, actor);
  }

  async listLoans(params?: { readerId?: string; status?: string; search?: string }): Promise<Loan[]> {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from('loans')
      .select('*, readers(full_name, document_id), loan_details(copy_id, condition_on_loan, condition_on_return, copies(code, book_id, books(title)))')
      .order('loan_date', { ascending: false });
    if (params?.readerId) query = query.eq('reader_id', params.readerId);
    if (params?.status) query = query.eq('status', params.status);
    const { data, error } = await query;
    if (error) mapPgError(error);

    return (data ?? []).map((row) => {
      const detail = (row.loan_details as Array<{
        copy_id: string;
        condition_on_loan: string;
        condition_on_return: string | null;
        copies?: { code: string; book_id: string; books?: { title: string } | null } | null;
      }> | null)?.[0];
      return {
        id: row.id,
        loanCode: row.loan_code,
        readerId: row.reader_id,
        readerName: (row.readers as { full_name?: string } | null)?.full_name ?? '',
        readerDocumentId: (row.readers as { document_id?: string } | null)?.document_id ?? '',
        staffProfileId: row.staff_profile_id,
        copyId: detail?.copy_id ?? '',
        copyCode: detail?.copies?.code ?? '',
        bookId: detail?.copies?.book_id ?? '',
        bookTitle: detail?.copies?.books?.title ?? '',
        conditionOnLoan: detail?.condition_on_loan ?? 'Bueno',
        conditionOnReturn: detail?.condition_on_return ?? null,
        loanDate: row.loan_date,
        dueDate: row.due_date,
        returnedAt: row.returned_at,
        status: row.status,
        renewalCount: row.renewal_count,
        notes: row.notes,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });
  }

  async createLoan(
    input: { readerId: string; copyId: string; conditionOnLoan: string; notes?: string | null },
    actor: SessionUser
  ): Promise<Loan> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc('create_loan_tx', {
      p_reader_id: input.readerId,
      p_copy_id: input.copyId,
      p_staff_profile_id: actor.id,
      p_condition_on_loan: input.conditionOnLoan,
      p_notes: input.notes ?? null,
    });
    if (error) mapPgError(error);
    const loans = await this.listLoans();
    const created = loans.find((l) => l.id === data);
    if (!created) throw new DomainRuleError('LOAN_NOT_FOUND', 'Préstamo creado pero no encontrado.', 500);
    return created;
  }

  async returnLoan(
    loanId: string,
    input: { conditionOnReturn: string; notes?: string | null },
    actor: SessionUser
  ) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc('return_loan_tx', {
      p_loan_id: loanId,
      p_staff_profile_id: actor.id,
      p_condition_on_return: input.conditionOnReturn,
      p_notes: input.notes ?? null,
    });
    if (error) mapPgError(error);
    const loans = await this.listLoans();
    const loan = loans.find((l) => l.id === loanId)!;
    const fines = await this.listFines({ readerId: loan.readerId });
    const fine = data?.fine_id ? fines.find((f) => f.id === data.fine_id) ?? null : null;
    return { loan, daysOverdue: Number(data?.days_overdue ?? 0), fine, assignedReservation: null };
  }

  async renewLoan(loanId: string, reason: string, actor: SessionUser): Promise<Loan> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc('renew_loan_tx', {
      p_loan_id: loanId,
      p_staff_profile_id: actor.id,
      p_reason: reason,
    });
    if (error) mapPgError(error);
    const loans = await this.listLoans();
    return loans.find((l) => l.id === loanId)!;
  }

  async listReservations(params?: { readerId?: string; bookId?: string; status?: string }): Promise<Reservation[]> {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from('reservations')
      .select('*, readers(full_name, document_id), books(title, isbn), reservation_queue(priority_position, is_active)')
      .order('reserved_at', { ascending: false });
    if (params?.readerId) query = query.eq('reader_id', params.readerId);
    if (params?.bookId) query = query.eq('book_id', params.bookId);
    if (params?.status) query = query.eq('status', params.status);
    const { data, error } = await query;
    if (error) mapPgError(error);
    return (data ?? []).map((row) => {
      const qRow = (row.reservation_queue as Array<{ priority_position: number; is_active: boolean }> | null)?.find(
        (q) => q.is_active
      );
      return {
        id: row.id,
        reservationCode: row.reservation_code,
        readerId: row.reader_id,
        readerName: (row.readers as { full_name?: string } | null)?.full_name ?? '',
        readerDocumentId: (row.readers as { document_id?: string } | null)?.document_id ?? '',
        bookId: row.book_id,
        bookTitle: (row.books as { title?: string } | null)?.title ?? '',
        bookIsbn: (row.books as { isbn?: string } | null)?.isbn ?? '',
        assignedCopyId: row.assigned_copy_id,
        status: row.status,
        queuePosition: qRow?.priority_position ?? null,
        reservedAt: row.reserved_at,
        expiresAt: row.expires_at,
        notifiedAt: row.notified_at,
        completedAt: row.completed_at,
        cancelledAt: row.cancelled_at,
        notes: row.notes,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });
  }

  async createReservation(input: { readerId: string; bookId: string; notes?: string | null }, actor: SessionUser): Promise<Reservation> {
    const supabase = await createSupabaseServerClient();
    const code = `RES-${Date.now().toString().slice(-6)}`;
    const { data, error } = await supabase
      .from('reservations')
      .insert({
        reservation_code: code,
        reader_id: input.readerId,
        book_id: input.bookId,
        status: 'PENDIENTE',
        notes: input.notes ?? null,
      })
      .select()
      .single();
    if (error) mapPgError(error);

    const { count } = await supabase
      .from('reservation_queue')
      .select('*', { count: 'exact', head: true })
      .eq('book_id', input.bookId)
      .eq('is_active', true);

    await supabase.from('reservation_queue').insert({
      reservation_id: data.id,
      book_id: input.bookId,
      reader_id: input.readerId,
      priority_position: (count ?? 0) + 1,
      is_active: true,
    });

    await supabase.from('audit_logs').insert({
      actor_profile_id: actor.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: 'RESERVATION_CREATED',
      entity_type: 'reservations',
      entity_id: data.id,
      summary: `Reserva ${code} creada`,
    });

    const list = await this.listReservations({ readerId: input.readerId });
    return list.find((r) => r.id === data.id)!;
  }

  async cancelReservation(reservationId: string, actor: SessionUser): Promise<Reservation> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from('reservations')
      .update({ status: 'CANCELADA', cancelled_at: new Date().toISOString() })
      .eq('id', reservationId);
    if (error) mapPgError(error);
    await supabase.from('reservation_queue').update({ is_active: false }).eq('reservation_id', reservationId);
    await supabase.from('audit_logs').insert({
      actor_profile_id: actor.id,
      actor_email: actor.email,
      actor_role: actor.role,
      action: 'RESERVATION_CANCELLED',
      entity_type: 'reservations',
      entity_id: reservationId,
      summary: `Reserva cancelada (${reservationId})`,
    });
    const list = await this.listReservations();
    return list.find((r) => r.id === reservationId)!;
  }

  async listFines(params?: { readerId?: string; status?: string }): Promise<Fine[]> {
    const supabase = await createSupabaseServerClient();
    let query = supabase.from('fines').select('*, readers(full_name, document_id), loans(loan_code)').order('issued_at', { ascending: false });
    if (params?.readerId) query = query.eq('reader_id', params.readerId);
    if (params?.status) query = query.eq('status', params.status);
    const { data, error } = await query;
    if (error) mapPgError(error);
    return (data ?? []).map((row) => {
      const amount = Number(row.amount);
      const paidAmount = Number(row.paid_amount);
      return {
        id: row.id,
        loanId: row.loan_id,
        loanCode: (row.loans as { loan_code?: string } | null)?.loan_code ?? '',
        readerId: row.reader_id,
        readerName: (row.readers as { full_name?: string } | null)?.full_name ?? '',
        readerDocumentId: (row.readers as { document_id?: string } | null)?.document_id ?? '',
        daysOverdue: row.days_overdue,
        dailyRate: Number(row.daily_rate),
        amount,
        paidAmount,
        balance: centsToDecimal(decimalToCents(amount) - decimalToCents(paidAmount)),
        status: row.status,
        reason: row.reason,
        issuedAt: row.issued_at,
        paidAt: row.paid_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });
  }

  async listPayments(params?: { readerId?: string; fineId?: string }): Promise<Payment[]> {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from('payments')
      .select('*, readers(full_name, document_id), profiles(full_name)')
      .order('paid_at', { ascending: false });
    if (params?.readerId) query = query.eq('reader_id', params.readerId);
    if (params?.fineId) query = query.eq('fine_id', params.fineId);
    const { data, error } = await query;
    if (error) mapPgError(error);
    return (data ?? []).map((row) => ({
      id: row.id,
      receiptNumber: row.receipt_number,
      fineId: row.fine_id,
      readerId: row.reader_id,
      readerName: (row.readers as { full_name?: string } | null)?.full_name ?? '',
      readerDocumentId: (row.readers as { document_id?: string } | null)?.document_id ?? '',
      recordedBy: row.recorded_by,
      recordedByName: (row.profiles as { full_name?: string } | null)?.full_name ?? '',
      amount: Number(row.amount),
      paymentMethod: row.payment_method as PaymentMethod,
      referenceNote: row.reference_note,
      paidAt: row.paid_at,
      createdAt: row.created_at,
    }));
  }

  async recordFinePayment(
    fineId: string,
    input: { amount: number; paymentMethod: PaymentMethod; referenceNote?: string | null },
    actor: SessionUser
  ) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc('register_fine_payment_tx', {
      p_fine_id: fineId,
      p_amount: input.amount,
      p_payment_method: input.paymentMethod,
      p_reference_note: input.referenceNote ?? null,
      p_staff_profile_id: actor.id,
    });
    if (error) mapPgError(error);
    const [payments, fines] = await Promise.all([this.listPayments({ fineId }), this.listFines()]);
    return {
      payment: payments.find((p) => p.id === data.payment_id)!,
      fine: fines.find((f) => f.id === fineId)!,
    };
  }

  async listNotifications(readerId: string): Promise<Notification[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('reader_id', readerId)
      .order('created_at', { ascending: false });
    if (error) mapPgError(error);
    return (data ?? []).map((n) => ({
      id: n.id,
      readerId: n.reader_id,
      profileId: n.profile_id,
      type: n.type,
      title: n.title,
      message: n.message,
      isRead: n.is_read,
      createdAt: n.created_at,
    }));
  }

  async markNotificationRead(notificationId: string, readerId: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    await supabase.from('notifications').update({ is_read: true }).eq('id', notificationId).eq('reader_id', readerId);
  }

  async getDashboardMetrics(): Promise<DashboardMetrics> {
    const [booksPage, copies, readers, loans, reservations, fines] = await Promise.all([
      this.listBooks({ page: 1, pageSize: 100 }),
      this.listCopies(),
      this.listReaders(),
      this.listLoans(),
      this.listReservations(),
      this.listFines(),
    ]);

    const pendingFines = fines.filter((f) => f.status === 'PENDIENTE' || f.status === 'PARCIAL');
    const pendingFinesCents = pendingFines.reduce((acc, f) => acc + decimalToCents(f.balance), 0);

    const kpis = {
      totalTitles: booksPage.total,
      totalCopies: copies.length,
      availableCopies: copies.filter((c) => c.status === 'DISPONIBLE').length,
      loanedCopies: copies.filter((c) => c.status === 'PRESTADO').length,
      activeReaders: readers.filter((r) => r.status === 'ACTIVO').length,
      currentLoans: loans.filter((l) => l.status === 'ACTIVO' || l.status === 'ATRASADO').length,
      overdueLoans: loans.filter((l) => l.status === 'ATRASADO').length,
      pendingReservations: reservations.filter((r) => r.status === 'PENDIENTE' || r.status === 'DISPONIBLE_RETIRO').length,
      pendingFinesCount: pendingFines.length,
      pendingFinesAmount: centsToDecimal(pendingFinesCents),
    };

    const returned = loans.filter((l) => l.status === 'DEVUELTO' && l.returnedAt);
    const onTime = returned.filter((l) => new Date(l.returnedAt!).getTime() <= new Date(l.dueDate).getTime()).length;
    const late = returned.length - onTime;

    return {
      kpis,
      loansByMonth: [],
      topCategories: [],
      topBooks: [],
      readerGrowth: [],
      returnPunctuality: [
        { name: 'A tiempo', value: onTime },
        { name: 'Con retraso', value: late },
      ],
    };
  }

  async getReportData(
    type: 'inventory' | 'loans' | 'returns' | 'readers' | 'fines' | 'reservations',
    filter: ReportFilter
  ): Promise<Array<Record<string, string | number>>> {
    const inRange = (d: string) => {
      const ymd = d.slice(0, 10);
      if (filter.from && ymd < filter.from) return false;
      if (filter.to && ymd > filter.to) return false;
      return true;
    };
    if (type === 'inventory') {
      const copies = await this.listCopies();
      return copies.filter((c) => inRange(c.acquisitionDate)).map((c) => ({
        Codigo: c.code, ISBN: c.bookIsbn ?? '', Titulo: c.bookTitle ?? '', Estado: c.status, Ubicacion: c.location, Adquisicion: c.acquisitionDate,
      }));
    }
    if (type === 'loans') {
      const loans = await this.listLoans();
      return loans.filter((l) => inRange(l.loanDate)).map((l) => ({
        Codigo: l.loanCode, Lector: l.readerName ?? '', Libro: l.bookTitle ?? '', Ejemplar: l.copyCode ?? '', FechaPrestamo: l.loanDate.slice(0, 10), Vencimiento: l.dueDate.slice(0, 10), Estado: l.status,
      }));
    }
    if (type === 'returns') {
      const loans = await this.listLoans();
      return loans.filter((l) => l.status === 'DEVUELTO' && l.returnedAt && inRange(l.returnedAt)).map((l) => ({
        Codigo: l.loanCode, Lector: l.readerName ?? '', Libro: l.bookTitle ?? '', Devolucion: l.returnedAt!.slice(0, 10), DiasRetraso: calculateDaysOverdue(new Date(l.dueDate), new Date(l.returnedAt!)),
      }));
    }
    if (type === 'readers') {
      const readers = await this.listReaders();
      return readers.filter((r) => inRange(r.registeredAt)).map((r) => ({
        Documento: r.documentId, Nombre: r.fullName, Correo: r.email, Estado: r.status, Registro: r.registeredAt.slice(0, 10),
      }));
    }
    if (type === 'fines') {
      const fines = await this.listFines();
      return fines.filter((f) => inRange(f.issuedAt)).map((f) => ({
        Prestamo: f.loanCode ?? '', Lector: f.readerName ?? '', DiasRetraso: f.daysOverdue, MontoUSD: f.amount, PagadoUSD: f.paidAmount, SaldoUSD: f.balance, Estado: f.status,
      }));
    }
    const res = await this.listReservations();
    return res.filter((r) => inRange(r.reservedAt)).map((r) => ({
      Codigo: r.reservationCode, Lector: r.readerName ?? '', Libro: r.bookTitle ?? '', Estado: r.status, FechaReserva: r.reservedAt.slice(0, 10),
    }));
  }

  async listAuditLogs(limit = 100): Promise<AuditLog[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(limit);
    if (error) mapPgError(error);
    return (data ?? []).map((row) => ({
      id: row.id,
      actorProfileId: row.actor_profile_id,
      actorEmail: row.actor_email,
      actorRole: row.actor_role,
      action: row.action,
      entityType: row.entity_type,
      entityId: row.entity_id,
      summary: row.summary,
      metadata: row.metadata ?? {},
      createdAt: row.created_at,
    }));
  }

  async getSettings(): Promise<SystemSettings> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from('system_settings').select('*');
    if (error) mapPgError(error);
    const map = new Map((data ?? []).map((r) => [r.setting_key as string, r.setting_value as string]));
    return {
      loanDurationDays: Number(map.get('loan_duration_days') ?? 14),
      maxActiveLoansPerReader: Number(map.get('max_active_loans_per_reader') ?? 3),
      maxRenewalsPerLoan: Number(map.get('max_renewals_per_loan') ?? 2),
      renewalExtensionDays: Number(map.get('renewal_extension_days') ?? 7),
      dailyFineRate: Number(map.get('daily_fine_rate') ?? 1.5),
      reservationHoldDays: Number(map.get('reservation_hold_days') ?? 3),
      libraryName: map.get('library_name') ?? 'BiblioTech — Biblioteca Central',
    };
  }

  async updateSettings(settings: SystemSettings, actor: SessionUser): Promise<SystemSettings> {
    const supabase = await createSupabaseServerClient();
    const entries: Array<[string, string]> = [
      ['loan_duration_days', String(settings.loanDurationDays)],
      ['max_active_loans_per_reader', String(settings.maxActiveLoansPerReader)],
      ['max_renewals_per_loan', String(settings.maxRenewalsPerLoan)],
      ['renewal_extension_days', String(settings.renewalExtensionDays)],
      ['daily_fine_rate', settings.dailyFineRate.toFixed(2)],
      ['reservation_hold_days', String(settings.reservationHoldDays)],
      ['library_name', sanitizeText(settings.libraryName)],
    ];
    for (const [key, value] of entries) {
      await supabase
        .from('system_settings')
        .update({ setting_value: value, updated_by: actor.id })
        .eq('setting_key', key);
    }
    return this.getSettings();
  }
}
