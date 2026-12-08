import { requireSupabase } from '../lib/supabase';
import type { CopyPhysicalCondition, Loan, Reservation, ReturnRecord } from '../types/bibliogest';

export const circulationService = {
  async syncStatuses(): Promise<void> {
    const sb = requireSupabase();
    const { error } = await sb.rpc('sync_circulation_statuses');
    if (error && !error.message.includes('restringida')) {
      throw new Error(error.message);
    }
  },

  // ---------------- PRÉSTAMOS ----------------
  async listLoans(): Promise<Loan[]> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('loans')
      .select(`
        *,
        reader:readers(*),
        librarian:profiles(id, full_name, email),
        items:loan_items(*, copy:book_copies(*), book:books(id, title, isbn))
      `)
      .order('loan_date', { ascending: false });

    if (error) throw new Error(error.message);
    return (data || []) as Loan[];
  },

  async createLoan(params: {
    readerId: string;
    copyIds: string[];
    dueDate?: string;
    observations?: string;
  }) {
    const sb = requireSupabase();
    const { data, error } = await sb.rpc('create_loan_transaction', {
      p_reader_id: params.readerId,
      p_copy_ids: params.copyIds,
      p_due_date: params.dueDate || null,
      p_observations: params.observations?.trim() || null,
    });
    if (error) throw new Error(error.message);
    return data as { loan_id: string; loan_code: string; due_date: string };
  },

  async cancelLoanIfAllowed(loanId: string, reason: string): Promise<void> {
    const sb = requireSupabase();
    const { data: items, error: itemsErr } = await sb
      .from('loan_items')
      .select('id, copy_id, book_id, status')
      .eq('loan_id', loanId);

    if (itemsErr) throw new Error(itemsErr.message);

    for (const item of items || []) {
      if (item.status === 'prestado') {
        await sb.from('book_copies').update({ status: 'disponible' }).eq('id', item.copy_id);
        await sb.from('inventory_movements').insert({
          copy_id: item.copy_id,
          book_id: item.book_id,
          movement_type: 'ajuste',
          previous_status: 'prestado',
          new_status: 'disponible',
          reference_id: loanId,
          notes: `Préstamo cancelado: ${reason}`,
        });
      }
    }

    const { error } = await sb
      .from('loans')
      .update({ status: 'cancelado', observations: reason })
      .eq('id', loanId);
    if (error) throw new Error(error.message);
  },

  // ---------------- DEVOLUCIONES ----------------
  async listReturns(): Promise<ReturnRecord[]> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('returns')
      .select(`
        *,
        loan:loans(id, loan_code, due_date, loan_date),
        copy:book_copies(*, book:books(id, title, isbn)),
        reader:readers(*),
        librarian:profiles(id, full_name)
      `)
      .order('return_date', { ascending: false });

    if (error) throw new Error(error.message);
    return (data || []) as ReturnRecord[];
  },

  async registerReturn(params: {
    loanItemId: string;
    physicalCondition: CopyPhysicalCondition;
    damageFineUsd: number;
    observations?: string;
  }) {
    const sb = requireSupabase();
    const { data, error } = await sb.rpc('register_return_transaction', {
      p_loan_item_id: params.loanItemId,
      p_physical_condition: params.physicalCondition,
      p_damage_fine_usd: params.damageFineUsd || 0,
      p_observations: params.observations?.trim() || null,
    });
    if (error) throw new Error(error.message);
    return data as {
      return_id: string;
      receipt_code: string;
      days_overdue: number;
      fine_amount: number;
      new_copy_status: string;
    };
  },

  // ---------------- RESERVAS ----------------
  async listReservations(): Promise<Reservation[]> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('reservations')
      .select(`
        *,
        reader:readers(*),
        book:books(id, title, isbn, cover_url),
        assigned_copy:book_copies(id, copy_code, location)
      `)
      .order('requested_at', { ascending: false });

    if (error) throw new Error(error.message);
    return (data || []) as Reservation[];
  },

  async createReservation(params: { bookId: string; readerId?: string; observations?: string }) {
    const sb = requireSupabase();
    const { data, error } = await sb.rpc('create_reader_reservation', {
      p_book_id: params.bookId,
      p_reader_id: params.readerId || null,
      p_observations: params.observations?.trim() || null,
    });
    if (error) throw new Error(error.message);
    return data as {
      reservation_id: string;
      status: string;
      assigned_copy_id: string | null;
      expires_at: string | null;
    };
  },

  async cancelReservation(reservationId: string) {
    const sb = requireSupabase();
    const { data, error } = await sb.rpc('cancel_reservation_transaction', {
      p_reservation_id: reservationId,
    });
    if (error) throw new Error(error.message);
    return data;
  },
};
