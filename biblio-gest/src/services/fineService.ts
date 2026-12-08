import { requireSupabase } from '../lib/supabase';
import type { Fine, FinePayment, FineReason, PaymentMethod } from '../types/bibliogest';

export const fineService = {
  async listFines(): Promise<Fine[]> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('fines')
      .select(`
        *,
        reader:readers(*),
        loan:loans(id, loan_code)
      `)
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    return (data || []) as Fine[];
  },

  async listFinePayments(fineId?: string): Promise<FinePayment[]> {
    const sb = requireSupabase();
    let query = sb
      .from('fine_payments')
      .select('*, registrar:profiles(id, full_name)')
      .order('paid_at', { ascending: false });

    if (fineId) query = query.eq('fine_id', fineId);

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []) as FinePayment[];
  },

  async createManualFine(params: {
    readerId: string;
    reason: FineReason;
    description: string;
    amount: number;
    loanId?: string;
    observations?: string;
  }) {
    const sb = requireSupabase();
    const { data, error } = await sb.rpc('create_manual_fine_transaction', {
      p_reader_id: params.readerId,
      p_reason: params.reason,
      p_description: params.description.trim(),
      p_amount: params.amount,
      p_loan_id: params.loanId || null,
      p_observations: params.observations?.trim() || null,
    });
    if (error) throw new Error(error.message);
    return data;
  },

  async registerFinePayment(params: {
    fineId: string;
    amount: number;
    paymentMethod: PaymentMethod;
    notes?: string;
  }) {
    const sb = requireSupabase();
    const { data, error } = await sb.rpc('register_fine_payment_transaction', {
      p_fine_id: params.fineId,
      p_amount: params.amount,
      p_payment_method: params.paymentMethod,
      p_notes: params.notes?.trim() || null,
    });
    if (error) throw new Error(error.message);
    return data as {
      payment_id: string;
      receipt_code: string;
      fine_status: string;
      remaining_balance: number;
    };
  },

  async annulFine(fineId: string, reason: string) {
    const sb = requireSupabase();
    const { data, error } = await sb.rpc('annul_fine_transaction', {
      p_fine_id: fineId,
      p_observations: reason.trim(),
    });
    if (error) throw new Error(error.message);
    return data;
  },
};
