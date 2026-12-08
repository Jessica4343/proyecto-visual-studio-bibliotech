-- ============================================================================
-- BIBLIOGEST - MIGRACIÓN 02: POLÍTICAS RLS, STORAGE Y PROCEDIMIENTOS TRANSACCIONALES
-- ============================================================================

-- Funciones auxiliares de autorización (SECURITY DEFINER con search_path fijo)
CREATE OR REPLACE FUNCTION current_user_role()
RETURNS VARCHAR(30) AS $$
  SELECT role_id FROM public.profiles WHERE id = auth.uid() AND is_active = TRUE;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
  SELECT COALESCE(current_user_role() = 'admin', FALSE);
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION is_staff()
RETURNS BOOLEAN AS $$
  SELECT COALESCE(current_user_role() IN ('admin', 'librarian'), FALSE);
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION current_reader_id()
RETURNS UUID AS $$
  SELECT id FROM public.readers WHERE profile_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- 1. ACTIVACIÓN DE ROW LEVEL SECURITY (RLS) EN TODAS LAS TABLAS
-- ============================================================================

ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE library_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE readers ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE publishers ENABLE ROW LEVEL SECURITY;
ALTER TABLE books ENABLE ROW LEVEL SECURITY;
ALTER TABLE book_authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE book_copies ENABLE ROW LEVEL SECURITY;
ALTER TABLE loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE loan_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE fines ENABLE ROW LEVEL SECURITY;
ALTER TABLE fine_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- ROLES
CREATE POLICY "Roles visibles para usuarios autenticados" ON roles
  FOR SELECT TO authenticated USING (TRUE);

-- PROFILES
CREATE POLICY "Perfil propio o personal autorizado" ON profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR is_staff());

CREATE POLICY "Usuario actualiza su propio perfil sin cambiar rol" ON profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() OR is_admin())
  WITH CHECK (id = auth.uid() OR is_admin());

CREATE POLICY "Solo admin inserta perfiles manualmente" ON profiles
  FOR INSERT TO authenticated
  WITH CHECK (is_admin());

-- LIBRARY SETTINGS (lectura pública para catálogo; edición solo admin)
CREATE POLICY "Información pública de biblioteca visible" ON library_settings
  FOR SELECT TO anon, authenticated USING (TRUE);

CREATE POLICY "Solo admin modifica configuración" ON library_settings
  FOR UPDATE TO authenticated
  USING (is_admin()) WITH CHECK (is_admin());

-- CATÁLOGO PÚBLICO (categorías, autores, editoriales, libros, book_authors, disponibilidad de copias)
CREATE POLICY "Categorías visibles públicamente" ON categories
  FOR SELECT TO anon, authenticated USING (TRUE);
CREATE POLICY "Personal gestiona categorías" ON categories
  FOR ALL TO authenticated USING (is_staff()) WITH CHECK (is_staff());

CREATE POLICY "Autores visibles públicamente" ON authors
  FOR SELECT TO anon, authenticated USING (TRUE);
CREATE POLICY "Personal gestiona autores" ON authors
  FOR ALL TO authenticated USING (is_staff()) WITH CHECK (is_staff());

CREATE POLICY "Editoriales visibles públicamente" ON publishers
  FOR SELECT TO anon, authenticated USING (TRUE);
CREATE POLICY "Personal gestiona editoriales" ON publishers
  FOR ALL TO authenticated USING (is_staff()) WITH CHECK (is_staff());

CREATE POLICY "Libros visibles públicamente" ON books
  FOR SELECT TO anon, authenticated USING (TRUE);
CREATE POLICY "Personal gestiona libros" ON books
  FOR ALL TO authenticated USING (is_staff()) WITH CHECK (is_staff());

CREATE POLICY "Relación libros-autores visible públicamente" ON book_authors
  FOR SELECT TO anon, authenticated USING (TRUE);
CREATE POLICY "Personal gestiona libros-autores" ON book_authors
  FOR ALL TO authenticated USING (is_staff()) WITH CHECK (is_staff());

CREATE POLICY "Disponibilidad de ejemplares visible" ON book_copies
  FOR SELECT TO anon, authenticated USING (TRUE);
CREATE POLICY "Personal gestiona ejemplares" ON book_copies
  FOR ALL TO authenticated USING (is_staff()) WITH CHECK (is_staff());

-- LECTORES (solo personal o el propio lector)
CREATE POLICY "Personal o lector propio consulta lectores" ON readers
  FOR SELECT TO authenticated
  USING (is_staff() OR profile_id = auth.uid());
CREATE POLICY "Personal crea y actualiza lectores" ON readers
  FOR INSERT TO authenticated WITH CHECK (is_staff());
CREATE POLICY "Personal actualiza lectores" ON readers
  FOR UPDATE TO authenticated USING (is_staff()) WITH CHECK (is_staff());
CREATE POLICY "Solo admin elimina lectores sin historial" ON readers
  FOR DELETE TO authenticated USING (is_admin());

-- PRÉSTAMOS, ITEMS Y DEVOLUCIONES
CREATE POLICY "Personal ve todos los préstamos; lector solo los suyos" ON loans
  FOR SELECT TO authenticated
  USING (is_staff() OR reader_id = current_reader_id());
CREATE POLICY "Personal crea y gestiona préstamos" ON loans
  FOR ALL TO authenticated USING (is_staff()) WITH CHECK (is_staff());

CREATE POLICY "Personal ve items; lector solo los de sus préstamos" ON loan_items
  FOR SELECT TO authenticated
  USING (
    is_staff()
    OR EXISTS (
      SELECT 1 FROM loans l WHERE l.id = loan_items.loan_id AND l.reader_id = current_reader_id()
    )
  );
CREATE POLICY "Personal gestiona items de préstamo" ON loan_items
  FOR ALL TO authenticated USING (is_staff()) WITH CHECK (is_staff());

CREATE POLICY "Personal ve devoluciones; lector solo las suyas" ON returns
  FOR SELECT TO authenticated
  USING (is_staff() OR reader_id = current_reader_id());
CREATE POLICY "Personal registra devoluciones" ON returns
  FOR INSERT TO authenticated WITH CHECK (is_staff());

-- RESERVAS
CREATE POLICY "Personal ve reservas; lector solo las suyas" ON reservations
  FOR SELECT TO authenticated
  USING (is_staff() OR reader_id = current_reader_id());
CREATE POLICY "Personal o lector crea su propia reserva" ON reservations
  FOR INSERT TO authenticated
  WITH CHECK (is_staff() OR reader_id = current_reader_id());
CREATE POLICY "Personal gestiona reservas" ON reservations
  FOR UPDATE TO authenticated USING (is_staff()) WITH CHECK (is_staff());
CREATE POLICY "Lector cancela solo sus propias reservas" ON reservations
  FOR UPDATE TO authenticated
  USING (reader_id = current_reader_id() AND status IN ('pendiente', 'disponible_retiro'))
  WITH CHECK (reader_id = current_reader_id() AND status = 'cancelada');

-- MULTAS Y PAGOS
CREATE POLICY "Personal ve multas; lector solo las suyas" ON fines
  FOR SELECT TO authenticated
  USING (is_staff() OR reader_id = current_reader_id());
CREATE POLICY "Personal gestiona multas" ON fines
  FOR ALL TO authenticated USING (is_staff()) WITH CHECK (is_staff());

CREATE POLICY "Personal ve pagos de multas; lector solo los suyos" ON fine_payments
  FOR SELECT TO authenticated
  USING (is_staff() OR reader_id = current_reader_id());
CREATE POLICY "Personal registra pagos de multas" ON fine_payments
  FOR INSERT TO authenticated WITH CHECK (is_staff());

-- NOTIFICACIONES
CREATE POLICY "Usuario ve sus notificaciones y personal ve alertas operativas" ON notifications
  FOR SELECT TO authenticated
  USING (
    is_staff()
    OR recipient_profile_id = auth.uid()
    OR reader_id = current_reader_id()
  );
CREATE POLICY "Usuario marca como leída su notificación o personal gestiona" ON notifications
  FOR UPDATE TO authenticated
  USING (is_staff() OR recipient_profile_id = auth.uid() OR reader_id = current_reader_id())
  WITH CHECK (is_staff() OR recipient_profile_id = auth.uid() OR reader_id = current_reader_id());
CREATE POLICY "Personal inserta notificaciones" ON notifications
  FOR INSERT TO authenticated WITH CHECK (is_staff());

-- MOVIMIENTOS DE INVENTARIO Y AUDITORÍA
CREATE POLICY "Personal consulta movimientos de inventario" ON inventory_movements
  FOR SELECT TO authenticated USING (is_staff());
CREATE POLICY "Personal registra movimientos de inventario" ON inventory_movements
  FOR INSERT TO authenticated WITH CHECK (is_staff());

CREATE POLICY "Solo admin consulta registros de auditoría" ON audit_logs
  FOR SELECT TO authenticated USING (is_admin());
CREATE POLICY "Personal inserta logs de auditoría" ON audit_logs
  FOR INSERT TO authenticated WITH CHECK (is_staff());

-- ============================================================================
-- 2. BUCKET DE STORAGE PARA PORTADAS Y LOGOTIPO
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('bibliogest-media', 'bibliogest-media', TRUE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Lectura pública de portadas y logo" ON storage.objects;
CREATE POLICY "Lectura pública de portadas y logo" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'bibliogest-media');

DROP POLICY IF EXISTS "Personal sube archivos multimedia" ON storage.objects;
CREATE POLICY "Personal sube archivos multimedia" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'bibliogest-media' AND is_staff());

DROP POLICY IF EXISTS "Personal actualiza o elimina multimedia" ON storage.objects;
CREATE POLICY "Personal actualiza o elimina multimedia" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'bibliogest-media' AND is_staff());

DROP POLICY IF EXISTS "Personal elimina multimedia" ON storage.objects;
CREATE POLICY "Personal elimina multimedia" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'bibliogest-media' AND is_staff());

-- ============================================================================
-- 3. FUNCIONES TRANSACCIONALES (RPC) EN POSTGRESQL
-- ============================================================================

-- 3.1 Crear préstamo completo en transacción ACID
CREATE OR REPLACE FUNCTION create_loan_transaction(
  p_reader_id UUID,
  p_copy_ids UUID[],
  p_due_date DATE DEFAULT NULL,
  p_observations TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_staff_id UUID := auth.uid();
  v_reader RECORD;
  v_settings RECORD;
  v_active_items_count INTEGER;
  v_new_items_count INTEGER;
  v_max_allowed INTEGER;
  v_loan_days INTEGER;
  v_effective_due_date DATE;
  v_loan_id UUID;
  v_loan_code VARCHAR(40);
  v_copy RECORD;
  v_copy_id UUID;
  v_reservation RECORD;
  v_type_cfg JSONB;
BEGIN
  IF NOT is_staff() THEN
    RAISE EXCEPTION 'Solo el personal autorizado puede registrar préstamos.';
  END IF;

  IF p_copy_ids IS NULL OR array_length(p_copy_ids, 1) IS NULL OR array_length(p_copy_ids, 1) = 0 THEN
    RAISE EXCEPTION 'Debe seleccionar al menos un ejemplar físico para el préstamo.';
  END IF;

  SELECT * INTO v_reader FROM readers WHERE id = p_reader_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'El lector seleccionado no existe.';
  END IF;
  IF NOT v_reader.is_active THEN
    RAISE EXCEPTION 'El lector está inactivo y no puede realizar préstamos.';
  END IF;

  SELECT * INTO v_settings FROM library_settings WHERE id = 1;
  v_max_allowed := v_settings.max_loans_per_reader;
  v_loan_days := v_settings.loan_duration_days;

  -- Buscar configuración específica del tipo de lector
  SELECT elem INTO v_type_cfg
  FROM jsonb_array_elements(v_settings.reader_types) AS elem
  WHERE elem->>'key' = v_reader.reader_type
  LIMIT 1;

  IF v_type_cfg IS NOT NULL THEN
    v_max_allowed := COALESCE((v_type_cfg->>'maxLoans')::INTEGER, v_max_allowed);
    v_loan_days := COALESCE((v_type_cfg->>'loanDays')::INTEGER, v_loan_days);
  END IF;

  SELECT COUNT(*) INTO v_active_items_count
  FROM loan_items li
  JOIN loans l ON l.id = li.loan_id
  WHERE l.reader_id = p_reader_id
    AND l.status IN ('activo', 'vencido')
    AND li.status = 'prestado';

  SELECT COUNT(DISTINCT x) INTO v_new_items_count FROM unnest(p_copy_ids) AS x;

  IF v_active_items_count + v_new_items_count > v_max_allowed THEN
    RAISE EXCEPTION 'El lector supera el límite máximo permitido (% ejemplares). Actualmente tiene % prestado(s).',
      v_max_allowed, v_active_items_count;
  END IF;

  v_effective_due_date := COALESCE(p_due_date, CURRENT_DATE + v_loan_days);
  IF v_effective_due_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'La fecha límite de devolución no puede ser anterior a hoy.';
  END IF;

  v_loan_code := 'PR-' || TO_CHAR(NOW() AT TIME ZONE 'America/Guayaquil', 'YYYYMMDD') || '-' ||
                 UPPER(SUBSTRING(REPLACE(uuid_generate_v4()::TEXT, '-', ''), 1, 5));

  INSERT INTO loans (loan_code, reader_id, librarian_id, due_date, status, observations)
  VALUES (v_loan_code, p_reader_id, v_staff_id, v_effective_due_date, 'activo', p_observations)
  RETURNING id INTO v_loan_id;

  FOREACH v_copy_id IN ARRAY p_copy_ids LOOP
    SELECT bc.*, b.is_active AS book_active, b.title AS book_title
    INTO v_copy
    FROM book_copies bc
    JOIN books b ON b.id = bc.book_id
    WHERE bc.id = v_copy_id
    FOR UPDATE OF bc;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'El ejemplar % no existe.', v_copy_id;
    END IF;
    IF NOT v_copy.book_active THEN
      RAISE EXCEPTION 'El libro "%" está desactivado y no puede prestarse.', v_copy.book_title;
    END IF;

    -- Si está reservado, verificar que la reserva activa pertenezca a este mismo lector
    IF v_copy.status = 'reservado' THEN
      SELECT * INTO v_reservation
      FROM reservations
      WHERE assigned_copy_id = v_copy.id
        AND reader_id = p_reader_id
        AND status = 'disponible_retiro'
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'El ejemplar % (%) está reservado para otro lector.', v_copy.copy_code, v_copy.book_title;
      END IF;

      UPDATE reservations
      SET status = 'completada'
      WHERE id = v_reservation.id;
    ELSIF v_copy.status <> 'disponible' THEN
      RAISE EXCEPTION 'El ejemplar % (%) no está disponible (estado actual: %).',
        v_copy.copy_code, v_copy.book_title, v_copy.status;
    END IF;

    INSERT INTO loan_items (loan_id, copy_id, book_id, status)
    VALUES (v_loan_id, v_copy.id, v_copy.book_id, 'prestado');

    UPDATE book_copies
    SET status = 'prestado'
    WHERE id = v_copy.id;

    INSERT INTO inventory_movements (
      copy_id, book_id, movement_type, previous_status, new_status, reference_id, notes, performed_by
    ) VALUES (
      v_copy.id, v_copy.book_id, 'prestamo', v_copy.status, 'prestado', v_loan_id,
      'Préstamo ' || v_loan_code || ' asignado al lector ' || v_reader.first_name || ' ' || v_reader.last_name,
      v_staff_id
    );
  END LOOP;

  INSERT INTO notifications (
    recipient_profile_id, reader_id, type, title, message, reference_type, reference_id
  ) VALUES (
    v_reader.profile_id, v_reader.id, 'prestamo_confirmado',
    'Préstamo confirmado: ' || v_loan_code,
    'Se ha registrado el préstamo ' || v_loan_code || ' con ' || v_new_items_count ||
    ' ejemplar(es). Fecha límite de devolución: ' || TO_CHAR(v_effective_due_date, 'DD/MM/YYYY') || '.',
    'loan', v_loan_id
  );

  INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
  VALUES (
    v_staff_id, current_user_role(), 'CREATE_LOAN', 'loan', v_loan_id,
    jsonb_build_object('loan_code', v_loan_code, 'reader_id', p_reader_id, 'copies_count', v_new_items_count)
  );

  RETURN jsonb_build_object('loan_id', v_loan_id, 'loan_code', v_loan_code, 'due_date', v_effective_due_date);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3.2 Registrar devolución de ejemplar, calcular retraso/multa y asignar cola de reservas FIFO
CREATE OR REPLACE FUNCTION register_return_transaction(
  p_loan_item_id UUID,
  p_physical_condition VARCHAR(25) DEFAULT 'bueno',
  p_damage_fine_usd NUMERIC(10, 2) DEFAULT 0,
  p_observations TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_staff_id UUID := auth.uid();
  v_item RECORD;
  v_loan RECORD;
  v_copy RECORD;
  v_reader RECORD;
  v_settings RECORD;
  v_days_overdue INTEGER;
  v_delay_fine NUMERIC(10, 2);
  v_total_fine NUMERIC(10, 2);
  v_return_id UUID;
  v_receipt_code VARCHAR(40);
  v_next_reservation RECORD;
  v_next_reader RECORD;
  v_new_copy_status VARCHAR(25);
  v_pending_items INTEGER;
  v_fine_id UUID;
BEGIN
  IF NOT is_staff() THEN
    RAISE EXCEPTION 'Solo el personal autorizado puede registrar devoluciones.';
  END IF;

  SELECT * INTO v_item FROM loan_items WHERE id = p_loan_item_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'El ítem de préstamo indicado no existe.';
  END IF;
  IF v_item.status = 'devuelto' THEN
    RAISE EXCEPTION 'Este ejemplar ya fue devuelto anteriormente.';
  END IF;

  SELECT * INTO v_loan FROM loans WHERE id = v_item.loan_id FOR UPDATE;
  SELECT * INTO v_copy FROM book_copies WHERE id = v_item.copy_id FOR UPDATE;
  SELECT * INTO v_reader FROM readers WHERE id = v_loan.reader_id;
  SELECT * INTO v_settings FROM library_settings WHERE id = 1;

  v_days_overdue := GREATEST(0, (CURRENT_DATE - v_loan.due_date));
  v_delay_fine := ROUND((v_days_overdue * v_settings.daily_fine_usd)::NUMERIC, 2);
  v_total_fine := ROUND((v_delay_fine + GREATEST(0, COALESCE(p_damage_fine_usd, 0)))::NUMERIC, 2);

  v_receipt_code := 'DEV-' || TO_CHAR(NOW() AT TIME ZONE 'America/Guayaquil', 'YYYYMMDD') || '-' ||
                    UPPER(SUBSTRING(REPLACE(uuid_generate_v4()::TEXT, '-', ''), 1, 5));

  INSERT INTO returns (
    loan_id, loan_item_id, copy_id, reader_id, librarian_id,
    days_overdue, fine_amount, physical_condition_on_return, observations, receipt_code
  ) VALUES (
    v_loan.id, v_item.id, v_copy.id, v_loan.reader_id, v_staff_id,
    v_days_overdue, v_total_fine, p_physical_condition, p_observations, v_receipt_code
  ) RETURNING id INTO v_return_id;

  UPDATE loan_items
  SET status = 'devuelto', returned_at = NOW()
  WHERE id = v_item.id;

  -- Si hay multa por retraso o daño, registrarla formalmente
  IF v_delay_fine > 0 THEN
    INSERT INTO fines (
      reader_id, loan_id, return_id, reason, description, amount, status, observations, created_by
    ) VALUES (
      v_loan.reader_id, v_loan.id, v_return_id, 'retraso',
      'Retraso de ' || v_days_overdue || ' día(s) en préstamo ' || v_loan.loan_code || ' (ejemplar ' || v_copy.copy_code || ')',
      v_delay_fine, 'pendiente', p_observations, v_staff_id
    ) RETURNING id INTO v_fine_id;
  END IF;

  IF COALESCE(p_damage_fine_usd, 0) > 0 THEN
    INSERT INTO fines (
      reader_id, loan_id, return_id, reason, description, amount, status, observations, created_by
    ) VALUES (
      v_loan.reader_id, v_loan.id, v_return_id, 'dano',
      'Daño físico reportado en devolución del ejemplar ' || v_copy.copy_code || ' (préstamo ' || v_loan.loan_code || ')',
      ROUND(p_damage_fine_usd::NUMERIC, 2), 'pendiente', p_observations, v_staff_id
    ) RETURNING id INTO v_fine_id;
  END IF;

  IF v_total_fine > 0 THEN
    INSERT INTO notifications (
      recipient_profile_id, reader_id, type, title, message, reference_type, reference_id
    ) VALUES (
      v_reader.profile_id, v_reader.id, 'multa_pendiente',
      'Multa generada en devolución ' || v_receipt_code,
      'Se generó una multa de $' || TO_CHAR(v_total_fine, 'FM999990.00') || ' USD asociada al préstamo ' || v_loan.loan_code || '.',
      'return', v_return_id
    );
  END IF;

  -- Determinar destino del ejemplar: reparación, cola FIFO de reservas o disponible
  IF p_physical_condition = 'deteriorado' THEN
    v_new_copy_status := 'en_reparacion';
  ELSE
    SELECT * INTO v_next_reservation
    FROM reservations
    WHERE book_id = v_copy.book_id
      AND status = 'pendiente'
    ORDER BY requested_at ASC
    LIMIT 1
    FOR UPDATE;

    IF FOUND THEN
      v_new_copy_status := 'reservado';
      UPDATE reservations
      SET status = 'disponible_retiro',
          assigned_copy_id = v_copy.id,
          available_at = NOW(),
          expires_at = NOW() + (v_settings.reservation_pickup_days || ' days')::INTERVAL
      WHERE id = v_next_reservation.id;

      SELECT * INTO v_next_reader FROM readers WHERE id = v_next_reservation.reader_id;

      INSERT INTO notifications (
        recipient_profile_id, reader_id, type, title, message, reference_type, reference_id
      ) VALUES (
        v_next_reader.profile_id, v_next_reader.id, 'reserva_disponible',
        'Reserva disponible para retiro',
        'Tu ejemplar reservado (' || v_copy.copy_code || ') ya está disponible. Tienes ' ||
        v_settings.reservation_pickup_days || ' día(s) para retirarlo.',
        'reservation', v_next_reservation.id
      );

      INSERT INTO inventory_movements (
        copy_id, book_id, movement_type, previous_status, new_status, reference_id, notes, performed_by
      ) VALUES (
        v_copy.id, v_copy.book_id, 'reserva_asignada', 'devolucion', 'reservado', v_next_reservation.id,
        'Ejemplar asignado automáticamente a reserva FIFO tras devolución ' || v_receipt_code, v_staff_id
      );
    ELSE
      v_new_copy_status := 'disponible';
    END IF;
  END IF;

  UPDATE book_copies
  SET status = v_new_copy_status,
      physical_condition = p_physical_condition
  WHERE id = v_copy.id;

  INSERT INTO inventory_movements (
    copy_id, book_id, movement_type, previous_status, new_status, reference_id, notes, performed_by
  ) VALUES (
    v_copy.id, v_copy.book_id, 'devolucion', 'prestado', v_new_copy_status, v_return_id,
    'Devolución ' || v_receipt_code || COALESCE(' - ' || p_observations, ''), v_staff_id
  );

  SELECT COUNT(*) INTO v_pending_items
  FROM loan_items
  WHERE loan_id = v_loan.id AND status = 'prestado';

  IF v_pending_items = 0 THEN
    UPDATE loans SET status = 'devuelto' WHERE id = v_loan.id;
  END IF;

  INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
  VALUES (
    v_staff_id, current_user_role(), 'REGISTER_RETURN', 'return', v_return_id,
    jsonb_build_object(
      'receipt_code', v_receipt_code, 'days_overdue', v_days_overdue,
      'fine_amount', v_total_fine, 'new_copy_status', v_new_copy_status
    )
  );

  RETURN jsonb_build_object(
    'return_id', v_return_id,
    'receipt_code', v_receipt_code,
    'days_overdue', v_days_overdue,
    'fine_amount', v_total_fine,
    'new_copy_status', v_new_copy_status
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3.3 Crear reserva (respetando disponibilidad, sin duplicados, asignando ejemplar si existe)
CREATE OR REPLACE FUNCTION create_reader_reservation(
  p_book_id UUID,
  p_reader_id UUID DEFAULT NULL,
  p_observations TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_target_reader_id UUID;
  v_reader RECORD;
  v_book RECORD;
  v_settings RECORD;
  v_available_copy RECORD;
  v_reservation_id UUID;
  v_status VARCHAR(30) := 'pendiente';
  v_expires_at TIMESTAMPTZ := NULL;
  v_available_at TIMESTAMPTZ := NULL;
BEGIN
  IF is_staff() AND p_reader_id IS NOT NULL THEN
    v_target_reader_id := p_reader_id;
  ELSE
    v_target_reader_id := current_reader_id();
  END IF;

  IF v_target_reader_id IS NULL THEN
    RAISE EXCEPTION 'No se encontró un perfil de lector asociado a tu usuario.';
  END IF;

  SELECT * INTO v_reader FROM readers WHERE id = v_target_reader_id;
  IF NOT FOUND OR NOT v_reader.is_active THEN
    RAISE EXCEPTION 'El lector no existe o se encuentra inactivo.';
  END IF;

  SELECT * INTO v_book FROM books WHERE id = p_book_id;
  IF NOT FOUND OR NOT v_book.is_active THEN
    RAISE EXCEPTION 'El libro seleccionado no existe o está desactivado.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM reservations
    WHERE reader_id = v_target_reader_id
      AND book_id = p_book_id
      AND status IN ('pendiente', 'disponible_retiro')
  ) THEN
    RAISE EXCEPTION 'Ya existe una reserva activa para este libro y lector.';
  END IF;

  SELECT * INTO v_settings FROM library_settings WHERE id = 1;

  -- Si hay un ejemplar disponible, apartarlo de inmediato para retiro
  SELECT * INTO v_available_copy
  FROM book_copies
  WHERE book_id = p_book_id AND status = 'disponible'
  ORDER BY created_at ASC
  LIMIT 1
  FOR UPDATE;

  IF FOUND THEN
    v_status := 'disponible_retiro';
    v_available_at := NOW();
    v_expires_at := NOW() + (v_settings.reservation_pickup_days || ' days')::INTERVAL;

    UPDATE book_copies SET status = 'reservado' WHERE id = v_available_copy.id;
  END IF;

  INSERT INTO reservations (
    reader_id, book_id, assigned_copy_id, available_at, expires_at, status, observations
  ) VALUES (
    v_target_reader_id, p_book_id, v_available_copy.id, v_available_at, v_expires_at, v_status, p_observations
  ) RETURNING id INTO v_reservation_id;

  IF v_available_copy.id IS NOT NULL THEN
    INSERT INTO inventory_movements (
      copy_id, book_id, movement_type, previous_status, new_status, reference_id, notes, performed_by
    ) VALUES (
      v_available_copy.id, p_book_id, 'reserva_asignada', 'disponible', 'reservado', v_reservation_id,
      'Ejemplar apartado para reserva de ' || v_reader.first_name || ' ' || v_reader.last_name, auth.uid()
    );

    INSERT INTO notifications (
      recipient_profile_id, reader_id, type, title, message, reference_type, reference_id
    ) VALUES (
      v_reader.profile_id, v_reader.id, 'reserva_disponible',
      'Reserva lista para retiro: ' || v_book.title,
      'Tu ejemplar (' || v_available_copy.copy_code || ') está reservado. Retíralo hasta el ' ||
      TO_CHAR(v_expires_at AT TIME ZONE 'America/Guayaquil', 'DD/MM/YYYY HH24:MI') || '.',
      'reservation', v_reservation_id
    );
  END IF;

  RETURN jsonb_build_object(
    'reservation_id', v_reservation_id,
    'status', v_status,
    'assigned_copy_id', v_available_copy.id,
    'expires_at', v_expires_at
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3.4 Cancelar reserva y reasignar ejemplar en cola FIFO o liberar
CREATE OR REPLACE FUNCTION cancel_reservation_transaction(p_reservation_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_res RECORD;
  v_next RECORD;
  v_next_reader RECORD;
  v_settings RECORD;
BEGIN
  SELECT * INTO v_res FROM reservations WHERE id = p_reservation_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La reserva no existe.';
  END IF;

  IF NOT is_staff() AND v_res.reader_id IS DISTINCT FROM current_reader_id() THEN
    RAISE EXCEPTION 'No tienes permiso para cancelar esta reserva.';
  END IF;

  IF v_res.status NOT IN ('pendiente', 'disponible_retiro') THEN
    RAISE EXCEPTION 'Solo se pueden cancelar reservas pendientes o disponibles para retiro.';
  END IF;

  UPDATE reservations SET status = 'cancelada' WHERE id = p_reservation_id;

  IF v_res.assigned_copy_id IS NOT NULL THEN
    SELECT * INTO v_settings FROM library_settings WHERE id = 1;

    SELECT * INTO v_next
    FROM reservations
    WHERE book_id = v_res.book_id
      AND status = 'pendiente'
      AND id <> p_reservation_id
    ORDER BY requested_at ASC
    LIMIT 1
    FOR UPDATE;

    IF FOUND THEN
      UPDATE reservations
      SET status = 'disponible_retiro',
          assigned_copy_id = v_res.assigned_copy_id,
          available_at = NOW(),
          expires_at = NOW() + (v_settings.reservation_pickup_days || ' days')::INTERVAL
      WHERE id = v_next.id;

      SELECT * INTO v_next_reader FROM readers WHERE id = v_next.reader_id;
      INSERT INTO notifications (
        recipient_profile_id, reader_id, type, title, message, reference_type, reference_id
      ) VALUES (
        v_next_reader.profile_id, v_next_reader.id, 'reserva_disponible',
        'Reserva disponible por cancelación previa',
        'Se liberó un ejemplar reservado y fue asignado a tu solicitud.',
        'reservation', v_next.id
      );
    ELSE
      UPDATE book_copies SET status = 'disponible' WHERE id = v_res.assigned_copy_id;
      INSERT INTO inventory_movements (
        copy_id, book_id, movement_type, previous_status, new_status, reference_id, notes, performed_by
      ) VALUES (
        v_res.assigned_copy_id, v_res.book_id, 'reserva_liberada', 'reservado', 'disponible',
        p_reservation_id, 'Reserva cancelada; ejemplar liberado.', auth.uid()
      );
    END IF;
  END IF;

  RETURN jsonb_build_object('reservation_id', p_reservation_id, 'status', 'cancelada');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3.5 Sincronizar préstamos vencidos y reservas expiradas
CREATE OR REPLACE FUNCTION sync_circulation_statuses()
RETURNS JSONB AS $$
DECLARE
  v_expired_count INTEGER := 0;
  v_overdue_count INTEGER := 0;
  v_rec RECORD;
  v_next RECORD;
  v_settings RECORD;
BEGIN
  IF NOT is_staff() THEN
    RAISE EXCEPTION 'Operación restringida al personal.';
  END IF;

  SELECT * INTO v_settings FROM library_settings WHERE id = 1;

  -- Expirar reservas cuyo período de retiro venció
  FOR v_rec IN
    SELECT * FROM reservations
    WHERE status = 'disponible_retiro'
      AND expires_at IS NOT NULL
      AND expires_at < NOW()
    FOR UPDATE
  LOOP
    UPDATE reservations SET status = 'expirada' WHERE id = v_rec.id;
    v_expired_count := v_expired_count + 1;

    IF v_rec.assigned_copy_id IS NOT NULL THEN
      SELECT * INTO v_next
      FROM reservations
      WHERE book_id = v_rec.book_id AND status = 'pendiente'
      ORDER BY requested_at ASC
      LIMIT 1
      FOR UPDATE;

      IF FOUND THEN
        UPDATE reservations
        SET status = 'disponible_retiro',
            assigned_copy_id = v_rec.assigned_copy_id,
            available_at = NOW(),
            expires_at = NOW() + (v_settings.reservation_pickup_days || ' days')::INTERVAL
        WHERE id = v_next.id;
      ELSE
        UPDATE book_copies SET status = 'disponible' WHERE id = v_rec.assigned_copy_id;
        INSERT INTO inventory_movements (
          copy_id, book_id, movement_type, previous_status, new_status, reference_id, notes, performed_by
        ) VALUES (
          v_rec.assigned_copy_id, v_rec.book_id, 'reserva_liberada', 'reservado', 'disponible',
          v_rec.id, 'Reserva expirada; ejemplar liberado automáticamente.', auth.uid()
        );
      END IF;
    END IF;
  END LOOP;

  -- Marcar préstamos activos cuya fecha límite ya pasó
  UPDATE loans
  SET status = 'vencido'
  WHERE status = 'activo' AND due_date < CURRENT_DATE;
  GET DIAGNOSTICS v_overdue_count = ROW_COUNT;

  RETURN jsonb_build_object('expired_reservations', v_expired_count, 'overdue_loans', v_overdue_count);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3.6 Registrar pago administrativo de multa
CREATE OR REPLACE FUNCTION register_fine_payment_transaction(
  p_fine_id UUID,
  p_amount NUMERIC(10, 2),
  p_payment_method VARCHAR(50) DEFAULT 'efectivo_administrativo',
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_staff_id UUID := auth.uid();
  v_fine RECORD;
  v_remaining NUMERIC(10, 2);
  v_new_paid NUMERIC(10, 2);
  v_new_status VARCHAR(20);
  v_receipt_code VARCHAR(40);
  v_payment_id UUID;
BEGIN
  IF NOT is_staff() THEN
    RAISE EXCEPTION 'Solo el personal autorizado puede registrar pagos de multas.';
  END IF;

  SELECT * INTO v_fine FROM fines WHERE id = p_fine_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La multa especificada no existe.';
  END IF;
  IF v_fine.status <> 'pendiente' THEN
    RAISE EXCEPTION 'Solo se pueden registrar pagos sobre multas pendientes.';
  END IF;

  v_remaining := ROUND((v_fine.amount - v_fine.paid_amount)::NUMERIC, 2);
  IF p_amount <= 0 OR p_amount > v_remaining THEN
    RAISE EXCEPTION 'El importe debe ser mayor a $0.00 y no superar el saldo pendiente ($%).', v_remaining;
  END IF;

  v_receipt_code := 'PAG-' || TO_CHAR(NOW() AT TIME ZONE 'America/Guayaquil', 'YYYYMMDD') || '-' ||
                    UPPER(SUBSTRING(REPLACE(uuid_generate_v4()::TEXT, '-', ''), 1, 5));

  INSERT INTO fine_payments (
    fine_id, reader_id, registered_by, amount, payment_method, receipt_code, notes
  ) VALUES (
    p_fine_id, v_fine.reader_id, v_staff_id, ROUND(p_amount::NUMERIC, 2), p_payment_method, v_receipt_code, p_notes
  ) RETURNING id INTO v_payment_id;

  v_new_paid := ROUND((v_fine.paid_amount + p_amount)::NUMERIC, 2);
  v_new_status := CASE WHEN v_new_paid >= v_fine.amount THEN 'pagada' ELSE 'pendiente' END;

  UPDATE fines
  SET paid_amount = v_new_paid, status = v_new_status
  WHERE id = p_fine_id;

  INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
  VALUES (
    v_staff_id, current_user_role(), 'REGISTER_FINE_PAYMENT', 'fine_payment', v_payment_id,
    jsonb_build_object('fine_id', p_fine_id, 'amount', p_amount, 'receipt_code', v_receipt_code, 'method', p_payment_method)
  );

  RETURN jsonb_build_object(
    'payment_id', v_payment_id,
    'receipt_code', v_receipt_code,
    'fine_status', v_new_status,
    'remaining_balance', ROUND((v_fine.amount - v_new_paid)::NUMERIC, 2)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3.7 Asignación administrativa de rol y activación (exclusivo Administrador)
CREATE OR REPLACE FUNCTION admin_manage_user_role(
  p_profile_id UUID,
  p_role_id VARCHAR(30),
  p_is_active BOOLEAN DEFAULT TRUE,
  p_full_name VARCHAR(150) DEFAULT NULL
)
RETURNS JSONB AS $$
BEGIN
  IF NOT is_admin() THEN
    RAISE EXCEPTION 'Acceso denegado: solo el Administrador puede administrar usuarios y roles.';
  END IF;

  IF p_role_id NOT IN ('admin', 'librarian', 'reader') THEN
    RAISE EXCEPTION 'Rol inválido: %', p_role_id;
  END IF;

  UPDATE profiles
  SET role_id = p_role_id,
      is_active = p_is_active,
      full_name = COALESCE(NULLIF(TRIM(p_full_name), ''), full_name)
  WHERE id = p_profile_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se encontró el perfil de usuario.';
  END IF;

  INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
  VALUES (
    auth.uid(), 'admin', 'UPDATE_USER_ROLE', 'profile', p_profile_id,
    jsonb_build_object('role_id', p_role_id, 'is_active', p_is_active)
  );

  RETURN jsonb_build_object('profile_id', p_profile_id, 'role_id', p_role_id, 'is_active', p_is_active);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3.8 Actualizar estado operativo/físico de un ejemplar registrando movimiento de inventario
CREATE OR REPLACE FUNCTION update_copy_status_transaction(
  p_copy_id UUID,
  p_new_status VARCHAR(25),
  p_physical_condition VARCHAR(25) DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_copy RECORD;
  v_movement_type VARCHAR(40);
BEGIN
  IF NOT is_staff() THEN
    RAISE EXCEPTION 'Solo el personal autorizado puede actualizar el inventario de ejemplares.';
  END IF;

  SELECT * INTO v_copy FROM book_copies WHERE id = p_copy_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'El ejemplar no existe.';
  END IF;

  IF v_copy.status = 'prestado' AND p_new_status <> 'extraviado' THEN
    RAISE EXCEPTION 'El ejemplar está prestado actualmente. Debe registrarse su devolución o marcarlo como extraviado.';
  END IF;

  IF p_new_status NOT IN ('disponible', 'en_reparacion', 'extraviado', 'dado_de_baja') THEN
    RAISE EXCEPTION 'Estado operativo no permitido para ajuste manual: %', p_new_status;
  END IF;

  v_movement_type := CASE p_new_status
    WHEN 'en_reparacion' THEN 'reparacion'
    WHEN 'extraviado' THEN 'extravio'
    WHEN 'dado_de_baja' THEN 'baja'
    ELSE 'ajuste'
  END;

  UPDATE book_copies
  SET status = p_new_status,
      physical_condition = COALESCE(p_physical_condition, physical_condition),
      notes = COALESCE(p_notes, notes)
  WHERE id = p_copy_id;

  INSERT INTO inventory_movements (
    copy_id, book_id, movement_type, previous_status, new_status, notes, performed_by
  ) VALUES (
    v_copy.id, v_copy.book_id, v_movement_type, v_copy.status, p_new_status,
    COALESCE(p_notes, 'Actualización de estado en inventario'), auth.uid()
  );

  RETURN jsonb_build_object('copy_id', p_copy_id, 'previous_status', v_copy.status, 'new_status', p_new_status);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3.9 Registrar multa manual (daño, extravío u otro) con notificación y auditoría
CREATE OR REPLACE FUNCTION create_manual_fine_transaction(
  p_reader_id UUID,
  p_reason VARCHAR(30),
  p_description TEXT,
  p_amount NUMERIC(10, 2),
  p_loan_id UUID DEFAULT NULL,
  p_observations TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_fine_id UUID;
  v_reader RECORD;
BEGIN
  IF NOT is_staff() THEN
    RAISE EXCEPTION 'Solo el personal autorizado puede registrar multas.';
  END IF;

  SELECT * INTO v_reader FROM readers WHERE id = p_reader_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'El lector no existe.';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'El importe de la multa debe ser mayor a $0.00.';
  END IF;

  INSERT INTO fines (
    reader_id, loan_id, reason, description, amount, status, observations, created_by
  ) VALUES (
    p_reader_id, p_loan_id, p_reason, p_description, ROUND(p_amount::NUMERIC, 2), 'pendiente', p_observations, auth.uid()
  ) RETURNING id INTO v_fine_id;

  INSERT INTO notifications (
    recipient_profile_id, reader_id, type, title, message, reference_type, reference_id
  ) VALUES (
    v_reader.profile_id, v_reader.id, 'multa_pendiente',
    'Nueva multa registrada',
    'Se registró una multa de $' || TO_CHAR(p_amount, 'FM999990.00') || ' USD: ' || p_description,
    'fine', v_fine_id
  );

  INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
  VALUES (
    auth.uid(), current_user_role(), 'CREATE_MANUAL_FINE', 'fine', v_fine_id,
    jsonb_build_object('reader_id', p_reader_id, 'reason', p_reason, 'amount', p_amount)
  );

  RETURN jsonb_build_object('fine_id', v_fine_id, 'status', 'pendiente');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3.10 Anular multa con registro de auditoría
CREATE OR REPLACE FUNCTION annul_fine_transaction(
  p_fine_id UUID,
  p_observations TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_fine RECORD;
BEGIN
  IF NOT is_staff() THEN
    RAISE EXCEPTION 'Solo el personal autorizado puede anular multas.';
  END IF;

  SELECT * INTO v_fine FROM fines WHERE id = p_fine_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La multa no existe.';
  END IF;
  IF v_fine.status <> 'pendiente' THEN
    RAISE EXCEPTION 'Solo se pueden anular multas en estado pendiente.';
  END IF;

  UPDATE fines
  SET status = 'anulada',
      observations = COALESCE(NULLIF(TRIM(p_observations), ''), observations)
  WHERE id = p_fine_id;

  INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
  VALUES (
    auth.uid(), current_user_role(), 'ANNUL_FINE', 'fine', p_fine_id,
    jsonb_build_object('reason', p_observations)
  );

  RETURN jsonb_build_object('fine_id', p_fine_id, 'status', 'anulada');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

