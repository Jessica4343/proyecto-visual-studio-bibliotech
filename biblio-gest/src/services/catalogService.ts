import { requireSupabase } from '../lib/supabase';
import type { Author, Book, Category, Publisher } from '../types/bibliogest';

export interface BookInput {
  isbn: string;
  title: string;
  subtitle?: string;
  description?: string;
  category_id: string;
  publisher_id: string;
  author_ids: string[];
  publication_year?: number | null;
  pages?: number | null;
  language: string;
  physical_location: string;
  cover_url?: string;
  is_active: boolean;
  initial_copies_count?: number;
}

export const catalogService = {
  // ---------------- CATEGORÍAS ----------------
  async listCategories(onlyActive = false): Promise<Category[]> {
    const sb = requireSupabase();
    let query = sb.from('categories').select('*').order('name', { ascending: true });
    if (onlyActive) query = query.eq('is_active', true);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []) as Category[];
  },

  async upsertCategory(payload: { id?: string; name: string; description?: string; is_active: boolean }): Promise<Category> {
    const sb = requireSupabase();
    const body = {
      name: payload.name.trim(),
      description: payload.description?.trim() || null,
      is_active: payload.is_active,
    };
    const { data, error } = payload.id
      ? await sb.from('categories').update(body).eq('id', payload.id).select('*').single()
      : await sb.from('categories').insert(body).select('*').single();
    if (error) throw new Error(error.message.includes('duplicate') ? 'Ya existe una categoría con ese nombre.' : error.message);
    return data as Category;
  },

  async toggleCategoryActive(id: string, isActive: boolean): Promise<void> {
    const sb = requireSupabase();
    const { error } = await sb.from('categories').update({ is_active: isActive }).eq('id', id);
    if (error) throw new Error(error.message);
  },

  // ---------------- AUTORES ----------------
  async listAuthors(onlyActive = false): Promise<Author[]> {
    const sb = requireSupabase();
    let query = sb.from('authors').select('*').order('last_name', { ascending: true });
    if (onlyActive) query = query.eq('is_active', true);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []) as Author[];
  },

  async upsertAuthor(payload: {
    id?: string;
    first_name: string;
    last_name: string;
    nationality?: string;
    biography?: string;
    is_active: boolean;
  }): Promise<Author> {
    const sb = requireSupabase();
    const body = {
      first_name: payload.first_name.trim(),
      last_name: payload.last_name.trim(),
      nationality: payload.nationality?.trim() || null,
      biography: payload.biography?.trim() || null,
      is_active: payload.is_active,
    };
    const { data, error } = payload.id
      ? await sb.from('authors').update(body).eq('id', payload.id).select('*').single()
      : await sb.from('authors').insert(body).select('*').single();
    if (error) throw new Error(error.message.includes('duplicate') ? 'Ya existe un autor con ese nombre y apellido.' : error.message);
    return data as Author;
  },

  async toggleAuthorActive(id: string, isActive: boolean): Promise<void> {
    const sb = requireSupabase();
    const { error } = await sb.from('authors').update({ is_active: isActive }).eq('id', id);
    if (error) throw new Error(error.message);
  },

  // ---------------- EDITORIALES ----------------
  async listPublishers(onlyActive = false): Promise<Publisher[]> {
    const sb = requireSupabase();
    let query = sb.from('publishers').select('*').order('name', { ascending: true });
    if (onlyActive) query = query.eq('is_active', true);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []) as Publisher[];
  },

  async upsertPublisher(payload: {
    id?: string;
    name: string;
    country: string;
    email?: string;
    phone?: string;
    address?: string;
    is_active: boolean;
  }): Promise<Publisher> {
    const sb = requireSupabase();
    const body = {
      name: payload.name.trim(),
      country: payload.country.trim(),
      email: payload.email?.trim() || null,
      phone: payload.phone?.trim() || null,
      address: payload.address?.trim() || null,
      is_active: payload.is_active,
    };
    const { data, error } = payload.id
      ? await sb.from('publishers').update(body).eq('id', payload.id).select('*').single()
      : await sb.from('publishers').insert(body).select('*').single();
    if (error) throw new Error(error.message.includes('duplicate') ? 'Ya existe una editorial con ese nombre.' : error.message);
    return data as Publisher;
  },

  async togglePublisherActive(id: string, isActive: boolean): Promise<void> {
    const sb = requireSupabase();
    const { error } = await sb.from('publishers').update({ is_active: isActive }).eq('id', id);
    if (error) throw new Error(error.message);
  },

  // ---------------- LIBROS ----------------
  async listBooks(options?: { onlyActive?: boolean }): Promise<Book[]> {
    const sb = requireSupabase();

    let query = sb
      .from('books_with_availability')
      .select('*')
      .order('title', { ascending: true });

    if (options?.onlyActive) {
      query = query.eq('is_active', true);
    }

    const [booksRes, categoriesRes, publishersRes, authorsRes, linksRes] = await Promise.all([
      query,
      sb.from('categories').select('*'),
      sb.from('publishers').select('*'),
      sb.from('authors').select('*'),
      sb.from('book_authors').select('*').order('author_order', { ascending: true }),
    ]);

    if (booksRes.error) throw new Error(booksRes.error.message);
    if (categoriesRes.error) throw new Error(categoriesRes.error.message);
    if (publishersRes.error) throw new Error(publishersRes.error.message);
    if (authorsRes.error) throw new Error(authorsRes.error.message);
    if (linksRes.error) throw new Error(linksRes.error.message);

    const catMap = new Map((categoriesRes.data || []).map((c) => [c.id, c as Category]));
    const pubMap = new Map((publishersRes.data || []).map((p) => [p.id, p as Publisher]));
    const authMap = new Map((authorsRes.data || []).map((a) => [a.id, a as Author]));

    const bookAuthorsMap = new Map<string, Author[]>();
    for (const link of linksRes.data || []) {
      const author = authMap.get(link.author_id);
      if (!author) continue;
      const arr = bookAuthorsMap.get(link.book_id) || [];
      arr.push(author);
      bookAuthorsMap.set(link.book_id, arr);
    }

    return (booksRes.data || []).map((row) => ({
      ...(row as Book),
      category: catMap.get(row.category_id) || null,
      publisher: pubMap.get(row.publisher_id) || null,
      authors: bookAuthorsMap.get(row.id) || [],
    }));
  },

  async createBook(input: BookInput): Promise<Book> {
    const sb = requireSupabase();
    const cleanIsbn = input.isbn.replace(/[-\s]/g, '').toUpperCase();

    const { data: book, error } = await sb
      .from('books')
      .insert({
        isbn: cleanIsbn,
        title: input.title.trim(),
        subtitle: input.subtitle?.trim() || null,
        description: input.description?.trim() || null,
        category_id: input.category_id,
        publisher_id: input.publisher_id,
        publication_year: input.publication_year || null,
        pages: input.pages || null,
        language: input.language.trim(),
        physical_location: input.physical_location.trim(),
        cover_url: input.cover_url?.trim() || null,
        is_active: input.is_active,
      })
      .select('*')
      .single();

    if (error) {
      throw new Error(
        error.message.includes('duplicate')
          ? 'Ya existe un libro registrado con ese ISBN.'
          : error.message
      );
    }

    const authorLinks = input.author_ids.map((authorId, idx) => ({
      book_id: book.id,
      author_id: authorId,
      author_order: idx + 1,
    }));
    const { error: linkError } = await sb.from('book_authors').insert(authorLinks);
    if (linkError) throw new Error(linkError.message);

    // Si se solicitaron ejemplares iniciales físicos, crearlos en book_copies + movimientos
    const copiesCount = input.initial_copies_count || 0;
    if (copiesCount > 0) {
      const stamp = Date.now().toString().slice(-5);
      const copies = Array.from({ length: copiesCount }).map((_, idx) => ({
        book_id: book.id,
        copy_code: `EJ-${cleanIsbn.slice(-4)}-${stamp}-${idx + 1}`,
        physical_condition: 'nuevo' as const,
        location: input.physical_location.trim(),
        status: 'disponible' as const,
      }));
      const { data: insertedCopies, error: copyError } = await sb
        .from('book_copies')
        .insert(copies)
        .select('*');
      if (copyError) throw new Error(copyError.message);

      if (insertedCopies && insertedCopies.length > 0) {
        await sb.from('inventory_movements').insert(
          insertedCopies.map((c) => ({
            copy_id: c.id,
            book_id: book.id,
            movement_type: 'adquisicion',
            previous_status: null,
            new_status: 'disponible',
            notes: 'Ejemplar inicial registrado al crear el libro',
          }))
        );
      }
    }

    const all = await this.listBooks();
    return all.find((b) => b.id === book.id)!;
  },

  async updateBook(bookId: string, input: BookInput): Promise<Book> {
    const sb = requireSupabase();
    const cleanIsbn = input.isbn.replace(/[-\s]/g, '').toUpperCase();

    const { error } = await sb
      .from('books')
      .update({
        isbn: cleanIsbn,
        title: input.title.trim(),
        subtitle: input.subtitle?.trim() || null,
        description: input.description?.trim() || null,
        category_id: input.category_id,
        publisher_id: input.publisher_id,
        publication_year: input.publication_year || null,
        pages: input.pages || null,
        language: input.language.trim(),
        physical_location: input.physical_location.trim(),
        cover_url: input.cover_url?.trim() || null,
        is_active: input.is_active,
      })
      .eq('id', bookId);

    if (error) {
      throw new Error(
        error.message.includes('duplicate')
          ? 'Otro libro ya utiliza ese ISBN.'
          : error.message
      );
    }

    await sb.from('book_authors').delete().eq('book_id', bookId);
    const authorLinks = input.author_ids.map((authorId, idx) => ({
      book_id: bookId,
      author_id: authorId,
      author_order: idx + 1,
    }));
    const { error: linkError } = await sb.from('book_authors').insert(authorLinks);
    if (linkError) throw new Error(linkError.message);

    const all = await this.listBooks();
    return all.find((b) => b.id === bookId)!;
  },

  async toggleBookActive(bookId: string, isActive: boolean): Promise<void> {
    const sb = requireSupabase();
    const { error } = await sb.from('books').update({ is_active: isActive }).eq('id', bookId);
    if (error) throw new Error(error.message);
  },

  async uploadMediaFile(file: File, folder: 'covers' | 'logos'): Promise<string> {
    const sb = requireSupabase();
    const ext = file.name.split('.').pop() || 'png';
    const filePath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error } = await sb.storage
      .from('bibliogest-media')
      .upload(filePath, file, { upsert: true });

    if (error) throw new Error(`Error al subir archivo: ${error.message}`);

    const { data } = sb.storage.from('bibliogest-media').getPublicUrl(filePath);
    return data.publicUrl;
  },

  async getBookLoanHistory(bookId: string) {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('loan_items')
      .select(`
        id, status, returned_at, created_at,
        copy:book_copies(id, copy_code),
        loan:loans(id, loan_code, loan_date, due_date, status, reader:readers(id, first_name, last_name, identification))
      `)
      .eq('book_id', bookId)
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    return data || [];
  },
};
