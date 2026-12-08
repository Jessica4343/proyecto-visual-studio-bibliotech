-- ============================================================================
-- BIBLIOTECH — MIGRACIÓN 0003: FUNCIONES TRANSACCIONALES CON BLOQUEO DE FILAS
-- Garantiza atomicidad, consistencia y prevención de préstamos concurrentes.
-- ============================================================================

-- 1. REGISTRAR PRÉSTAMO (con SELECT ... FOR UPDATE sobre ejemplar y lector)
CREATE OR REPLACE FUNCTION public.create_loan_tx(
  p_reader_id UUID,
  p_copy_id UUID,
  p_staff_profile_id UUID,
  p_condition_on_loan VARCHAR DEFAULT 'Bueno',
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reader RECORD;
  v_copy RECORD;
  v_active_loans INTEGER;
  v_max_loans INTEGER;
  v_loan_days INTEGER;
  v_loan_id UUID;
  v_loan_code VARCHAR(32);
  v_due_date TIMESTAMPTZ;
  v_unpaid_fines NUMERIC(10, 2);
BEGIN
  -- Bloquear lector y ejemplar para evitar condiciones de carrera
  SELECT * INTO v_reader FROM public.readers WHERE id = p_reader_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'READER_NOT_FOUND: El lector seleccionado no existe.';
  END IF;

  IF v_reader.status <> 'ACTIVO' THEN
    RAISE EXCEPTION 'READER_SUSPENDED: El lector se encuentra suspendido y no puede recibir préstamos.';
  END IF;

  SELECT * INTO v_copy FROM public.copies WHERE id = p_copy_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'COPY_NOT_FOUND: El ejemplar seleccionado no existe.';
  END IF;

  IF v_copy.status <> 'DISPONIBLE' THEN
    RAISE EXCEPTION 'COPY_NOT_AVAILABLE: El ejemplar % no está disponible (estado actual: %).', v_copy.code, v_copy.status;
  END IF;

  SELECT COALESCE((SELECT setting_value::INTEGER FROM public.system_settings WHERE setting_key = 'max_active_loans_per_reader'), 3)
  INTO v_max_loans;

  SELECT COALESCE((SELECT setting_value::INTEGER FROM public.system_settings WHERE setting_key = 'loan_duration_days'), 14)
  INTO v_loan_days;

  SELECT COUNT(*) INTO v_active_loans
  FROM public.loans
  WHERE reader_id = p_reader_id AND status IN ('ACTIVO', 'ATRASADO');

  IF v_active_loans >= v_max_loans THEN
    RAISE EXCEPTION 'LOAN_LIMIT_REACHED: El lector alcanzó el límite de % préstamos simultáneos.', v_max_loans;
  END IF;

  SELECT COALESCE(SUM(amount - paid_amount), 0.00) INTO v_unpaid_fines
  FROM public.fines
  WHERE reader_id = p_reader_id AND status IN ('PENDIENTE', 'PARCIAL');

  v_due_date := NOW() + make_interval(days => v_loan_days);
  v_loan_code := 'PR-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || UPPER(SUBSTR(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 6));

  INSERT INTO public.loans (loan_code, reader_id, staff_profile_id, loan_date, due_date, status, notes)
  VALUES (v_loan_code, p_reader_id, p_staff_profile_id, NOW(), v_due_date, 'ACTIVO', p_notes)
  RETURNING id INTO v_loan_id;

  INSERT INTO public.loan_details (loan_id, copy_id, condition_on_loan)
  VALUES (v_loan_id, p_copy_id, COALESCE(p_condition_on_loan, 'Bueno'));

  UPDATE public.copies SET status = 'PRESTADO' WHERE id = p_copy_id;

  -- Completar reserva disponible si pertenecía al mismo lector y libro
  UPDATE public.reservations
  SET status = 'COMPLETADA', completed_at = NOW()
  WHERE reader_id = p_reader_id
    AND book_id = v_copy.book_id
    AND status = 'DISPONIBLE_RETIRO';

  INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, summary, metadata)
  VALUES (
    p_staff_profile_id,
    'LOAN_CREATED',
    'loans',
    v_loan_id::TEXT,
    format('Préstamo %s registrado para %s (ejemplar %s)', v_loan_code, v_reader.full_name, v_copy.code),
    jsonb_build_object('copy_id', p_copy_id, 'reader_id', p_reader_id, 'due_date', v_due_date, 'unpaid_fines', v_unpaid_fines)
  );

  RETURN v_loan_id;
END;
$$;

-- 2. REGISTRAR DEVOLUCIÓN (calcula retraso, multa NUMERIC(10,2) y atiende cola de reservas)
CREATE OR REPLACE FUNCTION public.return_loan_tx(
  p_loan_id UUID,
  p_staff_profile_id UUID,
  p_condition_on_return VARCHAR DEFAULT 'Bueno',
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_loan RECORD;
  v_detail RECORD;
  v_copy RECORD;
  v_days_overdue INTEGER := 0;
  v_daily_rate NUMERIC(10, 2);
  v_fine_amount NUMERIC(10, 2) := 0.00;
  v_fine_id UUID := NULL;
  v_next_queue RECORD;
  v_hold_days INTEGER;
BEGIN
  SELECT * INTO v_loan FROM public.loans WHERE id = p_loan_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'LOAN_NOT_FOUND: El préstamo especificado no existe.';
  END IF;

  IF v_loan.status = 'DEVUELTO' THEN
    RAISE EXCEPTION 'LOAN_ALREADY_RETURNED: Este préstamo ya fue devuelto anteriormente.';
  END IF;

  SELECT * INTO v_detail FROM public.loan_details WHERE loan_id = p_loan_id LIMIT 1;
  SELECT * INTO v_copy FROM public.copies WHERE id = v_detail.copy_id FOR UPDATE;

  IF NOW() > v_loan.due_date THEN
    v_days_overdue := GREATEST(1, CEIL(EXTRACT(EPOCH FROM (NOW() - v_loan.due_date)) / 86400.0)::INTEGER);
  END IF;

  SELECT COALESCE((SELECT setting_value::NUMERIC(10,2) FROM public.system_settings WHERE setting_key = 'daily_fine_rate'), 1.50)
  INTO v_daily_rate;

  IF v_days_overdue > 0 THEN
    v_fine_amount := ROUND((v_days_overdue * v_daily_rate)::NUMERIC, 2);
    INSERT INTO public.fines (loan_id, reader_id, days_overdue, daily_rate, amount, paid_amount, status, reason)
    VALUES (
      p_loan_id,
      v_loan.reader_id,
      v_days_overdue,
      v_daily_rate,
      v_fine_amount,
      0.00,
      'PENDIENTE',
      format('Retraso de %s día(s) en devolución del préstamo %s', v_days_overdue, v_loan.loan_code)
    )
    RETURNING id INTO v_fine_id;

    INSERT INTO public.notifications (reader_id, type, title, message)
    VALUES (
      v_loan.reader_id,
      'MULTA_GENERADA',
      'Multa registrada por retraso',
      format('Se registró una multa de $%s por %s día(s) de retraso en el préstamo %s.', v_fine_amount, v_days_overdue, v_loan.loan_code)
    );
  END IF;

  UPDATE public.loans
  SET status = 'DEVUELTO', returned_at = NOW(), notes = COALESCE(p_notes, notes)
  WHERE id = p_loan_id;

  UPDATE public.loan_details
  SET condition_on_return = COALESCE(p_condition_on_return, 'Bueno')
  WHERE id = v_detail.id;

  -- Comprobar siguiente reserva pendiente en cola de espera
  SELECT rq.*, r.id AS res_id, r.reader_id AS res_reader_id
  INTO v_next_queue
  FROM public.reservation_queue rq
  JOIN public.reservations r ON r.id = rq.reservation_id
  WHERE rq.book_id = v_copy.book_id
    AND rq.is_active = TRUE
    AND r.status = 'PENDIENTE'
  ORDER BY rq.priority_position ASC, rq.queued_at ASC
  LIMIT 1
  FOR UPDATE OF rq;

  IF FOUND THEN
    SELECT COALESCE((SELECT setting_value::INTEGER FROM public.system_settings WHERE setting_key = 'reservation_hold_days'), 3)
    INTO v_hold_days;

    UPDATE public.copies SET status = 'RESERVADO' WHERE id = v_copy.id;
    UPDATE public.reservations
    SET status = 'DISPONIBLE_RETIRO',
        assigned_copy_id = v_copy.id,
        notified_at = NOW(),
        expires_at = NOW() + make_interval(days => v_hold_days)
    WHERE id = v_next_queue.res_id;

    UPDATE public.reservation_queue SET is_active = FALSE WHERE id = v_next_queue.id;

    INSERT INTO public.notifications (reader_id, type, title, message)
    VALUES (
      v_next_queue.res_reader_id,
      'RESERVA_DISPONIBLE',
      'Tu libro reservado está disponible',
      format('El ejemplar %s ya está disponible para retiro durante %s días.', v_copy.code, v_hold_days)
    );
  ELSE
    UPDATE public.copies SET status = 'DISPONIBLE' WHERE id = v_copy.id;
  END IF;

  INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, summary, metadata)
  VALUES (
    p_staff_profile_id,
    'LOAN_RETURNED',
    'loans',
    p_loan_id::TEXT,
    format('Devolución registrada para préstamo %s (%s días de retraso)', v_loan.loan_code, v_days_overdue),
    jsonb_build_object('days_overdue', v_days_overdue, 'fine_amount', v_fine_amount, 'fine_id', v_fine_id)
  );

  RETURN jsonb_build_object(
    'loan_id', p_loan_id,
    'days_overdue', v_days_overdue,
    'fine_amount', v_fine_amount,
    'fine_id', v_fine_id
  );
END;
$$;

-- 3. RENOVAR PRÉSTAMO
CREATE OR REPLACE FUNCTION public.renew_loan_tx(
  p_loan_id UUID,
  p_staff_profile_id UUID,
  p_reason TEXT DEFAULT 'Solicitud de renovación'
)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_loan RECORD;
  v_copy RECORD;
  v_max_renewals INTEGER;
  v_extension_days INTEGER;
  v_pending_reservations INTEGER;
  v_new_due_date TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_loan FROM public.loans WHERE id = p_loan_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'LOAN_NOT_FOUND: El préstamo no existe.';
  END IF;

  IF v_loan.status <> 'ACTIVO' THEN
    RAISE EXCEPTION 'LOAN_NOT_ACTIVE: Solo se pueden renovar préstamos activos sin devolución.';
  END IF;

  IF NOW() > v_loan.due_date THEN
    RAISE EXCEPTION 'LOAN_OVERDUE: No se puede renovar un préstamo vencido.';
  END IF;

  SELECT COALESCE((SELECT setting_value::INTEGER FROM public.system_settings WHERE setting_key = 'max_renewals_per_loan'), 2)
  INTO v_max_renewals;

  IF v_loan.renewal_count >= v_max_renewals THEN
    RAISE EXCEPTION 'RENEWAL_LIMIT_REACHED: Se alcanzó el máximo de % renovaciones permitidas.', v_max_renewals;
  END IF;

  SELECT c.* INTO v_copy
  FROM public.loan_details ld
  JOIN public.copies c ON c.id = ld.copy_id
  WHERE ld.loan_id = p_loan_id
  LIMIT 1;

  SELECT COUNT(*) INTO v_pending_reservations
  FROM public.reservations
  WHERE book_id = v_copy.book_id
    AND status IN ('PENDIENTE', 'DISPONIBLE_RETIRO')
    AND reader_id <> v_loan.reader_id;

  IF v_pending_reservations > 0 THEN
    RAISE EXCEPTION 'PENDING_RESERVATION_CONFLICT: Existen reservas pendientes para este libro; no es posible renovar.';
  END IF;

  SELECT COALESCE((SELECT setting_value::INTEGER FROM public.system_settings WHERE setting_key = 'renewal_extension_days'), 7)
  INTO v_extension_days;

  v_new_due_date := v_loan.due_date + make_interval(days => v_extension_days);

  INSERT INTO public.loan_renewals (loan_id, previous_due_date, new_due_date, renewed_by, reason)
  VALUES (p_loan_id, v_loan.due_date, v_new_due_date, p_staff_profile_id, p_reason);

  UPDATE public.loans
  SET due_date = v_new_due_date, renewal_count = renewal_count + 1
  WHERE id = p_loan_id;

  INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, summary, metadata)
  VALUES (
    p_staff_profile_id,
    'LOAN_RENEWED',
    'loans',
    p_loan_id::TEXT,
    format('Préstamo %s renovado hasta %s', v_loan.loan_code, v_new_due_date::DATE),
    jsonb_build_object('previous_due_date', v_loan.due_date, 'new_due_date', v_new_due_date)
  );

  RETURN v_new_due_date;
END;
$$;

-- 4. REGISTRAR PAGO ADMINISTRATIVO DE MULTA (NUMERIC(10,2))
CREATE OR REPLACE FUNCTION public.register_fine_payment_tx(
  p_fine_id UUID,
  p_amount NUMERIC(10, 2),
  p_payment_method VARCHAR,
  p_reference_note VARCHAR,
  p_staff_profile_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_fine RECORD;
  v_balance NUMERIC(10, 2);
  v_new_paid NUMERIC(10, 2);
  v_new_status VARCHAR(20);
  v_receipt VARCHAR(40);
  v_payment_id UUID;
BEGIN
  SELECT * INTO v_fine FROM public.fines WHERE id = p_fine_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'FINE_NOT_FOUND: La multa indicada no existe.';
  END IF;

  IF v_fine.status IN ('PAGADA', 'CONDONADA') THEN
    RAISE EXCEPTION 'FINE_ALREADY_SETTLED: La multa ya se encuentra saldada.';
  END IF;

  v_balance := ROUND((v_fine.amount - v_fine.paid_amount)::NUMERIC, 2);
  IF p_amount <= 0 OR p_amount > v_balance THEN
    RAISE EXCEPTION 'INVALID_PAYMENT_AMOUNT: El monto debe ser mayor a 0 y no superar el saldo ($%).', v_balance;
  END IF;

  v_new_paid := ROUND((v_fine.paid_amount + p_amount)::NUMERIC, 2);
  v_new_status := CASE WHEN v_new_paid >= v_fine.amount THEN 'PAGADA' ELSE 'PARCIAL' END;
  v_receipt := 'COMP-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || UPPER(SUBSTR(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 6));

  INSERT INTO public.payments (receipt_number, fine_id, reader_id, recorded_by, amount, payment_method, reference_note)
  VALUES (v_receipt, p_fine_id, v_fine.reader_id, p_staff_profile_id, p_amount, p_payment_method, p_reference_note)
  RETURNING id INTO v_payment_id;

  UPDATE public.fines
  SET paid_amount = v_new_paid,
      status = v_new_status,
      paid_at = CASE WHEN v_new_status = 'PAGADA' THEN NOW() ELSE paid_at END
  WHERE id = p_fine_id;

  INSERT INTO public.audit_logs (actor_profile_id, action, entity_type, entity_id, summary, metadata)
  VALUES (
    p_staff_profile_id,
    'FINE_PAYMENT_RECORDED',
    'payments',
    v_payment_id::TEXT,
    format('Pago administrativo %s por $%s (%s)', v_receipt, p_amount, p_payment_method),
    jsonb_build_object('fine_id', p_fine_id, 'receipt_number', v_receipt, 'new_status', v_new_status)
  );

  RETURN jsonb_build_object(
    'payment_id', v_payment_id,
    'receipt_number', v_receipt,
    'new_status', v_new_status,
    'remaining_balance', ROUND((v_fine.amount - v_new_paid)::NUMERIC, 2)
  );
END;
$$;
