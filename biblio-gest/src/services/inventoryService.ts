import { requireSupabase } from '../lib/supabase';
import type { BookCopy, CopyPhysicalCondition, CopyStatus, InventoryMovement } from '../types/bibliogest';

export interface CopyAcquisitionInput {
  book_id: string;
  copy_code: string;
  barcode?: string;
  physical_condition: CopyPhysicalCondition;
  location: string;
  acquisition_date: string;
  notes?: string;
}

export const inventoryService = {
  async listCopies(options?: { status?: CopyStatus; bookId?: string }): Promise<BookCopy[]> {
    const sb = requireSupabase();
    let query = sb
      .from('book_copies')
      .select('*, book:books(id, isbn, title, physical_location, cover_url)')
      .order('copy_code', { ascending: true });

    if (options?.status) query = query.eq('status', options.status);
    if (options?.bookId) query = query.eq('book_id', options.bookId);

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []) as BookCopy[];
  },

  async createCopyAcquisition(input: CopyAcquisitionInput): Promise<BookCopy> {
    const sb = requireSupabase();
    const { data: userRes } = await sb.auth.getUser();

    const { data: copy, error } = await sb
      .from('book_copies')
      .insert({
        book_id: input.book_id,
        copy_code: input.copy_code.trim().toUpperCase(),
        barcode: input.barcode?.trim() || null,
        physical_condition: input.physical_condition,
        location: input.location.trim(),
        acquisition_date: input.acquisition_date,
        status: 'disponible',
        notes: input.notes?.trim() || null,
      })
      .select('*, book:books(id, isbn, title, physical_location, cover_url)')
      .single();

    if (error) {
      if (error.message.includes('duplicate')) {
        throw new Error('Ya existe un ejemplar con ese código único o código de barras.');
      }
      throw new Error(error.message);
    }

    await sb.from('inventory_movements').insert({
      copy_id: copy.id,
      book_id: copy.book_id,
      movement_type: 'adquisicion',
      previous_status: null,
      new_status: 'disponible',
      notes: input.notes?.trim() || 'Adquisición registrada en inventario',
      performed_by: userRes.user?.id || null,
    });

    return copy as BookCopy;
  },

  async updateCopyStatus(params: {
    copyId: string;
    newStatus: 'disponible' | 'en_reparacion' | 'extraviado' | 'dado_de_baja';
    physicalCondition?: CopyPhysicalCondition;
    notes?: string;
  }) {
    const sb = requireSupabase();
    const { data, error } = await sb.rpc('update_copy_status_transaction', {
      p_copy_id: params.copyId,
      p_new_status: params.newStatus,
      p_physical_condition: params.physicalCondition || null,
      p_notes: params.notes || null,
    });
    if (error) throw new Error(error.message);
    return data;
  },

  async listMovements(limit = 150): Promise<InventoryMovement[]> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('inventory_movements')
      .select(`
        *,
        copy:book_copies(id, copy_code),
        book:books(id, title, isbn),
        performer:profiles(id, full_name)
      `)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw new Error(error.message);
    return (data || []) as InventoryMovement[];
  },
};
