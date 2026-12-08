-- ============================================================================
-- BIBLIOTECH — MIGRACIÓN 0001: ESQUEMA RELACIONAL NORMALIZADO (20 TABLAS)
-- Motor: PostgreSQL 15+ / Supabase
-- Reglas: NUMERIC(10,2) para valores monetarios; ON DELETE RESTRICT en tablas históricas.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Función genérica de actualización de marca temporal
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 1. ROLES Y PERMISOS (RBAC)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(32) NOT NULL UNIQUE CHECK (code IN ('ADMINISTRADOR', 'BIBLIOTECARIO', 'LECTOR')),
  name VARCHAR(80) NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(64) NOT NULL UNIQUE,
  module VARCHAR(40) NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (role_id, permission_id)
);

-- ============================================================================
-- 2. PERFILES DE USUARIO (VINCULADOS A SUPABASE AUTH)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  full_name VARCHAR(140) NOT NULL,
  email VARCHAR(180) NOT NULL UNIQUE,
  phone VARCHAR(30),
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. CATÁLOGO BIBLIOGRÁFICO
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL UNIQUE,
  slug VARCHAR(120) NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.authors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(160) NOT NULL,
  nationality VARCHAR(80),
  birth_year SMALLINT CHECK (birth_year IS NULL OR (birth_year >= -1000 AND birth_year <= 2100)),
  biography TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  isbn VARCHAR(20) NOT NULL UNIQUE,
  title VARCHAR(240) NOT NULL,
  subtitle VARCHAR(240),
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  publisher VARCHAR(140) NOT NULL,
  publication_year SMALLINT NOT NULL CHECK (publication_year >= 1450 AND publication_year <= 2100),
  language VARCHAR(40) NOT NULL DEFAULT 'Español',
  pages INTEGER CHECK (pages IS NULL OR pages > 0),
  edition VARCHAR(40),
  description TEXT NOT NULL,
  cover_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.book_authors (
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE RESTRICT,
  author_id UUID NOT NULL REFERENCES public.authors(id) ON DELETE RESTRICT,
  author_order SMALLINT NOT NULL DEFAULT 1 CHECK (author_order >= 1),
  PRIMARY KEY (book_id, author_id)
);

CREATE TABLE IF NOT EXISTS public.copies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE RESTRICT,
  code VARCHAR(40) NOT NULL UNIQUE,
  status VARCHAR(24) NOT NULL DEFAULT 'DISPONIBLE'
    CHECK (status IN ('DISPONIBLE', 'PRESTADO', 'RESERVADO', 'MANTENIMIENTO', 'PERDIDO')),
  location VARCHAR(120) NOT NULL,
  acquisition_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 4. LECTORES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.readers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE RESTRICT,
  document_id VARCHAR(32) NOT NULL UNIQUE,
  full_name VARCHAR(160) NOT NULL,
  email VARCHAR(180) NOT NULL UNIQUE,
  phone VARCHAR(30),
  address VARCHAR(240),
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVO' CHECK (status IN ('ACTIVO', 'SUSPENDIDO')),
  suspension_reason TEXT,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 5. CIRCULACIÓN: PRÉSTAMOS, DETALLES Y RENOVACIONES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loan_code VARCHAR(32) NOT NULL UNIQUE,
  reader_id UUID NOT NULL REFERENCES public.readers(id) ON DELETE RESTRICT,
  staff_profile_id UUID REFERENCES public.profiles(id) ON DELETE RESTRICT,
  loan_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  due_date TIMESTAMPTZ NOT NULL,
  returned_at TIMESTAMPTZ,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVO'
    CHECK (status IN ('ACTIVO', 'DEVUELTO', 'ATRASADO')),
  renewal_count SMALLINT NOT NULL DEFAULT 0 CHECK (renewal_count >= 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (due_date >= loan_date)
);

CREATE TABLE IF NOT EXISTS public.loan_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loan_id UUID NOT NULL REFERENCES public.loans(id) ON DELETE RESTRICT,
  copy_id UUID NOT NULL REFERENCES public.copies(id) ON DELETE RESTRICT,
  condition_on_loan VARCHAR(60) NOT NULL DEFAULT 'Bueno',
  condition_on_return VARCHAR(60),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (loan_id, copy_id)
);

CREATE TABLE IF NOT EXISTS public.loan_renewals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loan_id UUID NOT NULL REFERENCES public.loans(id) ON DELETE RESTRICT,
  previous_due_date TIMESTAMPTZ NOT NULL,
  new_due_date TIMESTAMPTZ NOT NULL,
  renewed_by UUID REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reason TEXT,
  renewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (new_due_date > previous_due_date)
);

-- ============================================================================
-- 6. RESERVAS Y COLA DE ESPERA
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_code VARCHAR(32) NOT NULL UNIQUE,
  reader_id UUID NOT NULL REFERENCES public.readers(id) ON DELETE RESTRICT,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE RESTRICT,
  assigned_copy_id UUID REFERENCES public.copies(id) ON DELETE RESTRICT,
  status VARCHAR(24) NOT NULL DEFAULT 'PENDIENTE'
    CHECK (status IN ('PENDIENTE', 'DISPONIBLE_RETIRO', 'COMPLETADA', 'CANCELADA', 'VENCIDA')),
  reserved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  notified_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Evita reservas activas duplicadas del mismo lector para el mismo libro
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_reader_book_reservation
  ON public.reservations (reader_id, book_id)
  WHERE status IN ('PENDIENTE', 'DISPONIBLE_RETIRO');

CREATE TABLE IF NOT EXISTS public.reservation_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id UUID NOT NULL UNIQUE REFERENCES public.reservations(id) ON DELETE RESTRICT,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE RESTRICT,
  reader_id UUID NOT NULL REFERENCES public.readers(id) ON DELETE RESTRICT,
  priority_position INTEGER NOT NULL CHECK (priority_position >= 1),
  queued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- ============================================================================
-- 7. MULTAS Y PAGOS ADMINISTRATIVOS (NUMERIC(10,2) — NUNCA FLOAT)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.fines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loan_id UUID NOT NULL REFERENCES public.loans(id) ON DELETE RESTRICT,
  reader_id UUID NOT NULL REFERENCES public.readers(id) ON DELETE RESTRICT,
  days_overdue INTEGER NOT NULL CHECK (days_overdue >= 0),
  daily_rate NUMERIC(10, 2) NOT NULL CHECK (daily_rate >= 0),
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  paid_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (paid_amount >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE'
    CHECK (status IN ('PENDIENTE', 'PARCIAL', 'PAGADA', 'CONDONADA')),
  reason TEXT NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (paid_amount <= amount)
);

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_number VARCHAR(40) NOT NULL UNIQUE,
  fine_id UUID NOT NULL REFERENCES public.fines(id) ON DELETE RESTRICT,
  reader_id UUID NOT NULL REFERENCES public.readers(id) ON DELETE RESTRICT,
  recorded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  payment_method VARCHAR(30) NOT NULL CHECK (payment_method IN ('EFECTIVO', 'TRANSFERENCIA', 'TARJETA_POS', 'OTRO')),
  reference_note VARCHAR(160),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 8. NOTIFICACIONES, AUDITORÍA Y CONFIGURACIÓN DEL SISTEMA
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reader_id UUID REFERENCES public.readers(id) ON DELETE RESTRICT,
  profile_id UUID REFERENCES public.profiles(id) ON DELETE RESTRICT,
  type VARCHAR(32) NOT NULL CHECK (type IN ('RESERVA_DISPONIBLE', 'PRESTAMO_VENCIDO', 'MULTA_GENERADA', 'SISTEMA')),
  title VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_profile_id UUID REFERENCES public.profiles(id) ON DELETE RESTRICT,
  actor_email VARCHAR(180),
  actor_role VARCHAR(32),
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(80),
  summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.system_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key VARCHAR(64) NOT NULL UNIQUE,
  setting_value VARCHAR(240) NOT NULL,
  value_type VARCHAR(20) NOT NULL CHECK (value_type IN ('INTEGER', 'DECIMAL', 'STRING', 'BOOLEAN')),
  description TEXT NOT NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE RESTRICT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- ÍNDICES DE RENDIMIENTO
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_books_category_id ON public.books(category_id);
CREATE INDEX IF NOT EXISTS idx_books_title ON public.books(title);
CREATE INDEX IF NOT EXISTS idx_copies_book_id_status ON public.copies(book_id, status);
CREATE INDEX IF NOT EXISTS idx_readers_status ON public.readers(status);
CREATE INDEX IF NOT EXISTS idx_loans_reader_status ON public.loans(reader_id, status);
CREATE INDEX IF NOT EXISTS idx_loans_due_date ON public.loans(due_date) WHERE status IN ('ACTIVO', 'ATRASADO');
CREATE INDEX IF NOT EXISTS idx_loan_details_copy_id ON public.loan_details(copy_id);
CREATE INDEX IF NOT EXISTS idx_reservations_book_status ON public.reservations(book_id, status);
CREATE INDEX IF NOT EXISTS idx_reservation_queue_book_active ON public.reservation_queue(book_id, priority_position) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_fines_reader_status ON public.fines(reader_id, status);
CREATE INDEX IF NOT EXISTS idx_payments_fine_id ON public.payments(fine_id);
CREATE INDEX IF NOT EXISTS idx_notifications_reader_read ON public.notifications(reader_id, is_read);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- ============================================================================
-- TRIGGERS UPDATED_AT
-- ============================================================================

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'roles', 'profiles', 'categories', 'authors', 'books',
    'copies', 'readers', 'loans', 'reservations', 'fines'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- ============================================================================
-- CATÁLOGO BASE DE ROLES, PERMISOS Y PARÁMETROS INICIALES (PRODUCCIÓN)
-- ============================================================================

INSERT INTO public.roles (code, name, description) VALUES
  ('ADMINISTRADOR', 'Administrador', 'Acceso total a todos los módulos, configuración y auditoría.'),
  ('BIBLIOTECARIO', 'Bibliotecario', 'Gestión operativa de catálogo, ejemplares, lectores, circulación, reservas y cobro de multas.'),
  ('LECTOR', 'Lector', 'Consulta del catálogo digital, gestión de reservas propias, historial y perfil.')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.permissions (code, module, description) VALUES
  ('catalog:read', 'catalog', 'Consultar libros, autores, categorías y ejemplares'),
  ('catalog:write', 'catalog', 'Crear, editar y eliminar elementos del catálogo'),
  ('readers:read', 'readers', 'Consultar directorio de lectores'),
  ('readers:write', 'readers', 'Registrar, editar, activar y suspender lectores'),
  ('loans:manage', 'circulation', 'Registrar préstamos, devoluciones y renovaciones'),
  ('reservations:manage', 'reservations', 'Gestionar reservas y colas de espera'),
  ('reservations:self', 'reservations', 'Crear y cancelar reservas propias'),
  ('fines:read', 'fines', 'Consultar multas y pagos'),
  ('fines:collect', 'fines', 'Registrar pagos administrativos de multas'),
  ('reports:view', 'reports', 'Consultar dashboard gerencial y exportar reportes'),
  ('audit:view', 'audit', 'Consultar bitácora de auditoría'),
  ('settings:manage', 'settings', 'Administrar parámetros globales del sistema y usuarios')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r CROSS JOIN public.permissions p
WHERE r.code = 'ADMINISTRADOR'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r JOIN public.permissions p ON p.code IN (
  'catalog:read', 'catalog:write', 'readers:read', 'readers:write',
  'loans:manage', 'reservations:manage', 'fines:read', 'fines:collect', 'reports:view'
)
WHERE r.code = 'BIBLIOTECARIO'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r JOIN public.permissions p ON p.code IN (
  'catalog:read', 'reservations:self'
)
WHERE r.code = 'LECTOR'
ON CONFLICT DO NOTHING;

INSERT INTO public.system_settings (setting_key, setting_value, value_type, description) VALUES
  ('loan_duration_days', '14', 'INTEGER', 'Días calendario estándar de préstamo por ejemplar'),
  ('max_active_loans_per_reader', '3', 'INTEGER', 'Número máximo de préstamos simultáneos permitidos por lector'),
  ('max_renewals_per_loan', '2', 'INTEGER', 'Cantidad máxima de renovaciones permitidas por préstamo'),
  ('renewal_extension_days', '7', 'INTEGER', 'Días adicionales otorgados en cada renovación'),
  ('daily_fine_rate', '1.50', 'DECIMAL', 'Tarifa diaria de multa por retraso en USD'),
  ('reservation_hold_days', '3', 'INTEGER', 'Días de vigencia para retirar un libro reservado disponible'),
  ('library_name', 'BiblioTech — Biblioteca Central', 'STRING', 'Nombre oficial de la biblioteca mostrado en comprobantes y reportes')
ON CONFLICT (setting_key) DO NOTHING;

-- Trigger de creación automática de perfil LECTOR al registrarse en Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reader_role_id UUID;
  v_full_name TEXT;
BEGIN
  SELECT id INTO v_reader_role_id FROM public.roles WHERE code = 'LECTOR' LIMIT 1;
  v_full_name := COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1));

  INSERT INTO public.profiles (id, role_id, full_name, email, phone)
  VALUES (
    NEW.id,
    v_reader_role_id,
    v_full_name,
    NEW.email,
    NEW.raw_user_meta_data ->> 'phone'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
