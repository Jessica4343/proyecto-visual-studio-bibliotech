-- ============================================================================
-- BIBLIOTECH — MIGRACIÓN 0002: SEGURIDAD A NIVEL DE FILA (ROW LEVEL SECURITY)
-- Principio: Nunca confiar en el rol del cliente; toda verificación se ejecuta en DB.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS VARCHAR
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.code
  FROM public.profiles p
  JOIN public.roles r ON r.id = p.role_id
  WHERE p.id = auth.uid() AND p.is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() IN ('ADMINISTRADOR', 'BIBLIOTECARIO'), FALSE);
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'ADMINISTRADOR', FALSE);
$$;

CREATE OR REPLACE FUNCTION public.current_reader_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.readers WHERE profile_id = auth.uid() LIMIT 1;
$$;

-- Habilitar RLS en las 20 tablas
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.book_authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.copies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.readers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_renewals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservation_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- ROLES, PERMISOS Y CONFIGURACIÓN
CREATE POLICY roles_read_auth ON public.roles FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY roles_admin_all ON public.roles FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY permissions_read_staff ON public.permissions FOR SELECT TO authenticated USING (public.is_staff());
CREATE POLICY role_permissions_read_staff ON public.role_permissions FOR SELECT TO authenticated USING (public.is_staff());

CREATE POLICY system_settings_read_auth ON public.system_settings FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY system_settings_admin_write ON public.system_settings FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- PROFILES (cada usuario ve y actualiza su nombre/teléfono; solo admin cambia roles/estado)
CREATE POLICY profiles_select_own_or_staff ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_staff());
CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role_id = (SELECT role_id FROM public.profiles WHERE id = auth.uid()));
CREATE POLICY profiles_admin_all ON public.profiles FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- CATÁLOGO PÚBLICO (lectura abierta para portal digital, escritura solo personal autorizado)
CREATE POLICY categories_public_read ON public.categories FOR SELECT USING (TRUE);
CREATE POLICY categories_staff_write ON public.categories FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY authors_public_read ON public.authors FOR SELECT USING (TRUE);
CREATE POLICY authors_staff_write ON public.authors FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY books_public_read ON public.books FOR SELECT USING (TRUE);
CREATE POLICY books_staff_write ON public.books FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY book_authors_public_read ON public.book_authors FOR SELECT USING (TRUE);
CREATE POLICY book_authors_staff_write ON public.book_authors FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY copies_public_read ON public.copies FOR SELECT USING (TRUE);
CREATE POLICY copies_staff_write ON public.copies FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

-- LECTORES (aislamiento estricto: un lector JAMÁS ve datos de otro lector)
CREATE POLICY readers_select_own_or_staff ON public.readers FOR SELECT TO authenticated
  USING (profile_id = auth.uid() OR public.is_staff());
CREATE POLICY readers_staff_write ON public.readers FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

-- PRÉSTAMOS, DETALLES Y RENOVACIONES
CREATE POLICY loans_select_own_or_staff ON public.loans FOR SELECT TO authenticated
  USING (reader_id = public.current_reader_id() OR public.is_staff());
CREATE POLICY loans_staff_write ON public.loans FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY loan_details_select_own_or_staff ON public.loan_details FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.loans l
      WHERE l.id = loan_details.loan_id
        AND (l.reader_id = public.current_reader_id() OR public.is_staff())
    )
  );
CREATE POLICY loan_details_staff_write ON public.loan_details FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY loan_renewals_select_own_or_staff ON public.loan_renewals FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.loans l
      WHERE l.id = loan_renewals.loan_id
        AND (l.reader_id = public.current_reader_id() OR public.is_staff())
    )
  );
CREATE POLICY loan_renewals_staff_write ON public.loan_renewals FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

-- RESERVAS Y COLA DE ESPERA
CREATE POLICY reservations_select_own_or_staff ON public.reservations FOR SELECT TO authenticated
  USING (reader_id = public.current_reader_id() OR public.is_staff());
CREATE POLICY reservations_insert_own_or_staff ON public.reservations FOR INSERT TO authenticated
  WITH CHECK (reader_id = public.current_reader_id() OR public.is_staff());
CREATE POLICY reservations_update_own_or_staff ON public.reservations FOR UPDATE TO authenticated
  USING (reader_id = public.current_reader_id() OR public.is_staff())
  WITH CHECK (reader_id = public.current_reader_id() OR public.is_staff());

CREATE POLICY reservation_queue_select_own_or_staff ON public.reservation_queue FOR SELECT TO authenticated
  USING (reader_id = public.current_reader_id() OR public.is_staff());
CREATE POLICY reservation_queue_staff_write ON public.reservation_queue FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

-- MULTAS Y PAGOS ADMINISTRATIVOS
CREATE POLICY fines_select_own_or_staff ON public.fines FOR SELECT TO authenticated
  USING (reader_id = public.current_reader_id() OR public.is_staff());
CREATE POLICY fines_staff_write ON public.fines FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY payments_select_own_or_staff ON public.payments FOR SELECT TO authenticated
  USING (reader_id = public.current_reader_id() OR public.is_staff());
CREATE POLICY payments_staff_insert ON public.payments FOR INSERT TO authenticated
  WITH CHECK (public.is_staff() AND recorded_by = auth.uid());

-- NOTIFICACIONES Y AUDITORÍA
CREATE POLICY notifications_select_own_or_staff ON public.notifications FOR SELECT TO authenticated
  USING (reader_id = public.current_reader_id() OR profile_id = auth.uid() OR public.is_staff());
CREATE POLICY notifications_update_own ON public.notifications FOR UPDATE TO authenticated
  USING (reader_id = public.current_reader_id() OR profile_id = auth.uid() OR public.is_staff());
CREATE POLICY notifications_staff_insert ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (public.is_staff());

CREATE POLICY audit_logs_admin_read ON public.audit_logs FOR SELECT TO authenticated
  USING (public.is_admin());
CREATE POLICY audit_logs_auth_insert ON public.audit_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_staff() OR actor_profile_id = auth.uid());
