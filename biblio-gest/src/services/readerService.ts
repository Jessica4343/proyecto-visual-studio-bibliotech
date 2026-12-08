import { requireSupabase } from '../lib/supabase';
import type { Fine, Loan, Reader, ReaderType, Reservation } from '../types/bibliogest';

export interface ReaderInput {
  identification: string;
  first_name: string;
  last_name: string;
  birth_date?: string;
  email: string;
  phone: string;
  address: string;
  reader_type: ReaderType;
  is_active: boolean;
  notes?: string;
}

export const readerService = {
  async listReaders(onlyActive = false): Promise<Reader[]> {
    const sb = requireSupabase();
    let query = sb.from('readers').select('*').order('last_name', { ascending: true });
    if (onlyActive) query = query.eq('is_active', true);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []) as Reader[];
  },

  async createReader(input: ReaderInput): Promise<Reader> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('readers')
      .insert({
        identification: input.identification.trim(),
        first_name: input.first_name.trim(),
        last_name: input.last_name.trim(),
        birth_date: input.birth_date || null,
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        address: input.address.trim(),
        reader_type: input.reader_type,
        is_active: input.is_active,
        notes: input.notes?.trim() || null,
      })
      .select('*')
      .single();

    if (error) {
      if (error.message.includes('readers_identification_key')) {
        throw new Error('Ya existe un lector registrado con esa cédula o identificación.');
      }
      if (error.message.includes('readers_email_key')) {
        throw new Error('Ya existe un lector registrado con ese correo electrónico.');
      }
      throw new Error(error.message);
    }
    return data as Reader;
  },

  async updateReader(id: string, input: ReaderInput): Promise<Reader> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('readers')
      .update({
        identification: input.identification.trim(),
        first_name: input.first_name.trim(),
        last_name: input.last_name.trim(),
        birth_date: input.birth_date || null,
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        address: input.address.trim(),
        reader_type: input.reader_type,
        is_active: input.is_active,
        notes: input.notes?.trim() || null,
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      if (error.message.includes('readers_identification_key')) {
        throw new Error('Otra persona ya utiliza esa identificación.');
      }
      if (error.message.includes('readers_email_key')) {
        throw new Error('Otra persona ya utiliza ese correo electrónico.');
      }
      throw new Error(error.message);
    }
    return data as Reader;
  },

  async toggleReaderActive(id: string, isActive: boolean): Promise<void> {
    const sb = requireSupabase();
    const { error } = await sb.from('readers').update({ is_active: isActive }).eq('id', id);
    if (error) throw new Error(error.message);
  },

  async getReaderHistoryBundle(readerId: string): Promise<{
    loans: Loan[];
    fines: Fine[];
    reservations: Reservation[];
  }> {
    const sb = requireSupabase();
    const [loansRes, finesRes, resRes] = await Promise.all([
      sb
        .from('loans')
        .select('*, items:loan_items(*, copy:book_copies(id, copy_code), book:books(id, title, isbn))')
        .eq('reader_id', readerId)
        .order('loan_date', { ascending: false }),
      sb.from('fines').select('*').eq('reader_id', readerId).order('created_at', { ascending: false }),
      sb
        .from('reservations')
        .select('*, book:books(id, title, isbn)')
        .eq('reader_id', readerId)
        .order('requested_at', { ascending: false }),
    ]);

    if (loansRes.error) throw new Error(loansRes.error.message);
    if (finesRes.error) throw new Error(finesRes.error.message);
    if (resRes.error) throw new Error(resRes.error.message);

    return {
      loans: (loansRes.data || []) as Loan[],
      fines: (finesRes.data || []) as Fine[],
      reservations: (resRes.data || []) as Reservation[],
    };
  },
};
