-- ============================================================================
-- BIBLIOGEST - MIGRACIÓN 01: ESQUEMA RELACIONAL NORMALIZADO DE BASE DE DATOS
-- Sistema Web de Gestión Bibliotecaria (Modelo: Biblioteca Única)
-- País: Ecuador | Moneda: USD | Zona Horaria: America/Guayaquil
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Limpieza ordenada para reinstalación limpia en entornos de desarrollo
DROP VIEW IF EXISTS books_with_availability CASCADE;
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS inventory_movements CASCADE;
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS fine_payments CASCADE;
DROP TABLE IF EXISTS fines CASCADE;
DROP TABLE IF EXISTS reservations CASCADE;
DROP TABLE IF EXISTS returns CASCADE;
DROP TABLE IF EXISTS loan_items CASCADE;
DROP TABLE IF EXISTS loans CASCADE;
DROP TABLE IF EXISTS book_copies CASCADE;
DROP TABLE IF EXISTS book_authors CASCADE;
DROP TABLE IF EXISTS books CASCADE;
DROP TABLE IF EXISTS publishers CASCADE;
DROP TABLE IF EXISTS authors CASCADE;
DROP TABLE IF EXISTS categories CASCADE;
DROP TABLE IF EXISTS readers CASCADE;
DROP TABLE IF EXISTS library_settings CASCADE;
DROP TABLE IF EXISTS profiles CASCADE;
DROP TABLE IF EXISTS roles CASCADE;

-- ============================================================================
-- 1. ROLES Y PERFILES DE USUARIO
-- ============================================================================

CREATE TABLE roles (
  id VARCHAR(30) PRIMARY KEY CHECK (id IN ('admin', 'librarian', 'reader')),
  name VARCHAR(80) NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role_id VARCHAR(30) NOT NULL DEFAULT 'reader' REFERENCES roles(id) ON DELETE RESTRICT,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(30),
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_profiles_role ON profiles(role_id);
CREATE INDEX idx_profiles_email ON profiles(email);

-- ============================================================================
-- 2. CONFIGURACIÓN GENERAL DE LA BIBLIOTECA
-- ============================================================================

CREATE TABLE library_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  library_name VARCHAR(160) NOT NULL DEFAULT 'BiblioGest — Biblioteca Central',
  logo_url TEXT,
  address VARCHAR(255) NOT NULL DEFAULT 'Av. Amazonas N34-120 y Atahualpa, Quito, Ecuador',
  phone VARCHAR(40) NOT NULL DEFAULT '+593 2 245 6789',
  email VARCHAR(160) NOT NULL DEFAULT 'contacto@bibliogest.ec',
  opening_hours VARCHAR(120) NOT NULL DEFAULT 'Lunes a Viernes 08:00 - 18:00 | Sábados 09:00 - 13:00',
  working_days TEXT[] NOT NULL DEFAULT ARRAY['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'],
  non_working_days TEXT[] NOT NULL DEFAULT ARRAY['2026-01-01', '2026-05-01', '2026-08-10', '2026-11-02', '2026-12-25'],
  max_loans_per_reader INTEGER NOT NULL DEFAULT 3 CHECK (max_loans_per_reader BETWEEN 1 AND 20),
  loan_duration_days INTEGER NOT NULL DEFAULT 7 CHECK (loan_duration_days BETWEEN 1 AND 90),
  daily_fine_usd NUMERIC(10, 2) NOT NULL DEFAULT 0.50 CHECK (daily_fine_usd >= 0),
  reservation_pickup_days INTEGER NOT NULL DEFAULT 2 CHECK (reservation_pickup_days BETWEEN 1 AND 15),
  reader_types JSONB NOT NULL DEFAULT '[
    {"key": "estudiante", "label": "Estudiante", "maxLoans": 3, "loanDays": 7},
    {"key": "docente", "label": "Docente", "maxLoans": 5, "loanDays": 15},
    {"key": "administrativo", "label": "Administrativo", "maxLoans": 3, "loanDays": 10},
    {"key": "publico_general", "label": "Público general", "maxLoans": 2, "loanDays": 5}
  ]'::JSONB,
  loan_policies TEXT NOT NULL DEFAULT 'Los ejemplares deben devolverse en buen estado dentro del plazo establecido. El retraso genera multa diaria en USD según tarifa vigente.',
  email_notifications_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. LECTORES
-- ============================================================================

CREATE TABLE readers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id UUID UNIQUE REFERENCES profiles(id) ON DELETE SET NULL,
  identification VARCHAR(20) NOT NULL UNIQUE,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  birth_date DATE,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(30) NOT NULL,
  address VARCHAR(255) NOT NULL,
  reader_type VARCHAR(30) NOT NULL DEFAULT 'estudiante'
    CHECK (reader_type IN ('estudiante', 'docente', 'administrativo', 'publico_general')),
  registered_at DATE NOT NULL DEFAULT CURRENT_DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_readers_identification ON readers(identification);
CREATE INDEX idx_readers_full_name ON readers(last_name, first_name);
CREATE INDEX idx_readers_type ON readers(reader_type);

-- ============================================================================
-- 4. CATÁLOGO BIBLIOGRÁFICO (CATEGORÍAS, AUTORES, EDITORIALES, LIBROS)
-- ============================================================================

CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(120) NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE authors (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  first_name VARCHAR(120) NOT NULL,
  last_name VARCHAR(120) NOT NULL,
  nationality VARCHAR(80),
  biography TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_author_name UNIQUE (first_name, last_name)
);

CREATE TABLE publishers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(150) NOT NULL UNIQUE,
  country VARCHAR(80) NOT NULL DEFAULT 'Ecuador',
  email VARCHAR(255),
  phone VARCHAR(30),
  address VARCHAR(255),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE books (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  isbn VARCHAR(20) NOT NULL UNIQUE,
  title VARCHAR(220) NOT NULL,
  subtitle VARCHAR(220),
  description TEXT,
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  publisher_id UUID NOT NULL REFERENCES publishers(id) ON DELETE RESTRICT,
  publication_year INTEGER CHECK (publication_year IS NULL OR (publication_year BETWEEN 1450 AND 2100)),
  pages INTEGER CHECK (pages IS NULL OR pages > 0),
  language VARCHAR(60) NOT NULL DEFAULT 'Español',
  physical_location VARCHAR(120) NOT NULL DEFAULT 'Estantería General',
  cover_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_books_title ON books(title);
CREATE INDEX idx_books_category ON books(category_id);
CREATE INDEX idx_books_publisher ON books(publisher_id);
CREATE INDEX idx_books_active ON books(is_active);

CREATE TABLE book_authors (
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES authors(id) ON DELETE RESTRICT,
  author_order INTEGER NOT NULL DEFAULT 1 CHECK (author_order >= 1),
  PRIMARY KEY (book_id, author_id)
);

CREATE INDEX idx_book_authors_author ON book_authors(author_id);

-- ============================================================================
-- 5. INVENTARIO DE EJEMPLARES FÍSICOS
-- ============================================================================

CREATE TABLE book_copies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE RESTRICT,
  copy_code VARCHAR(60) NOT NULL UNIQUE,
  barcode VARCHAR(80) UNIQUE,
  physical_condition VARCHAR(25) NOT NULL DEFAULT 'bueno'
    CHECK (physical_condition IN ('nuevo', 'bueno', 'regular', 'deteriorado')),
  location VARCHAR(120) NOT NULL DEFAULT 'Estantería General',
  acquisition_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status VARCHAR(25) NOT NULL DEFAULT 'disponible'
    CHECK (status IN ('disponible', 'prestado', 'reservado', 'en_reparacion', 'extraviado', 'dado_de_baja')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_book_copies_book ON book_copies(book_id);
CREATE INDEX idx_book_copies_status ON book_copies(status);

-- Vista real de disponibilidad calculada exclusivamente desde ejemplares físicos
CREATE VIEW books_with_availability AS
SELECT
  b.*,
  COALESCE(COUNT(bc.id), 0)::INTEGER AS total_copies,
  COALESCE(COUNT(bc.id) FILTER (WHERE bc.status = 'disponible'), 0)::INTEGER AS available_copies,
  COALESCE(COUNT(bc.id) FILTER (WHERE bc.status = 'prestado'), 0)::INTEGER AS loaned_copies,
  COALESCE(COUNT(bc.id) FILTER (WHERE bc.status = 'reservado'), 0)::INTEGER AS reserved_copies,
  COALESCE(COUNT(bc.id) FILTER (WHERE bc.status IN ('en_reparacion', 'extraviado', 'dado_de_baja')), 0)::INTEGER AS unavailable_copies
FROM books b
LEFT JOIN book_copies bc ON bc.book_id = b.id
GROUP BY b.id;

-- ============================================================================
-- 6. CIRCULACIÓN: PRÉSTAMOS, DETALLES Y DEVOLUCIONES
-- ============================================================================

CREATE TABLE loans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  loan_code VARCHAR(40) NOT NULL UNIQUE,
  reader_id UUID NOT NULL REFERENCES readers(id) ON DELETE RESTRICT,
  librarian_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  loan_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  due_date DATE NOT NULL,
  status VARCHAR(25) NOT NULL DEFAULT 'activo'
    CHECK (status IN ('activo', 'devuelto', 'vencido', 'cancelado')),
  observations TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_loans_reader ON loans(reader_id);
CREATE INDEX idx_loans_status ON loans(status);
CREATE INDEX idx_loans_due_date ON loans(due_date);

CREATE TABLE loan_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  loan_id UUID NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
  copy_id UUID NOT NULL REFERENCES book_copies(id) ON DELETE RESTRICT,
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE RESTRICT,
  status VARCHAR(25) NOT NULL DEFAULT 'prestado'
    CHECK (status IN ('prestado', 'devuelto', 'extraviado')),
  returned_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_loan_copy UNIQUE (loan_id, copy_id)
);

CREATE INDEX idx_loan_items_loan ON loan_items(loan_id);
CREATE INDEX idx_loan_items_copy ON loan_items(copy_id);
CREATE INDEX idx_loan_items_status ON loan_items(status);

CREATE TABLE returns (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  loan_id UUID NOT NULL REFERENCES loans(id) ON DELETE RESTRICT,
  loan_item_id UUID NOT NULL UNIQUE REFERENCES loan_items(id) ON DELETE RESTRICT,
  copy_id UUID NOT NULL REFERENCES book_copies(id) ON DELETE RESTRICT,
  reader_id UUID NOT NULL REFERENCES readers(id) ON DELETE RESTRICT,
  librarian_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  return_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  days_overdue INTEGER NOT NULL DEFAULT 0 CHECK (days_overdue >= 0),
  fine_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (fine_amount >= 0),
  physical_condition_on_return VARCHAR(25) NOT NULL DEFAULT 'bueno'
    CHECK (physical_condition_on_return IN ('nuevo', 'bueno', 'regular', 'deteriorado')),
  observations TEXT,
  receipt_code VARCHAR(40) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_returns_loan ON returns(loan_id);
CREATE INDEX idx_returns_reader ON returns(reader_id);
CREATE INDEX idx_returns_date ON returns(return_date);

-- ============================================================================
-- 7. RESERVAS
-- ============================================================================

CREATE TABLE reservations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reader_id UUID NOT NULL REFERENCES readers(id) ON DELETE RESTRICT,
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE RESTRICT,
  assigned_copy_id UUID REFERENCES book_copies(id) ON DELETE SET NULL,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  available_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  status VARCHAR(30) NOT NULL DEFAULT 'pendiente'
    CHECK (status IN ('pendiente', 'disponible_retiro', 'completada', 'cancelada', 'expirada')),
  observations TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_unique_active_reservation
  ON reservations(reader_id, book_id)
  WHERE status IN ('pendiente', 'disponible_retiro');

CREATE INDEX idx_reservations_book_queue ON reservations(book_id, status, requested_at);
CREATE INDEX idx_reservations_reader ON reservations(reader_id);

-- ============================================================================
-- 8. MULTAS Y PAGOS
-- ============================================================================

CREATE TABLE fines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reader_id UUID NOT NULL REFERENCES readers(id) ON DELETE RESTRICT,
  loan_id UUID REFERENCES loans(id) ON DELETE SET NULL,
  return_id UUID REFERENCES returns(id) ON DELETE SET NULL,
  reason VARCHAR(30) NOT NULL CHECK (reason IN ('retraso', 'dano', 'extravio', 'otro')),
  description TEXT NOT NULL,
  fine_date DATE NOT NULL DEFAULT CURRENT_DATE,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  paid_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0 AND paid_amount <= amount),
  status VARCHAR(20) NOT NULL DEFAULT 'pendiente'
    CHECK (status IN ('pendiente', 'pagada', 'anulada')),
  observations TEXT,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_fines_reader ON fines(reader_id);
CREATE INDEX idx_fines_status ON fines(status);

CREATE TABLE fine_payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fine_id UUID NOT NULL REFERENCES fines(id) ON DELETE RESTRICT,
  reader_id UUID NOT NULL REFERENCES readers(id) ON DELETE RESTRICT,
  registered_by UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  payment_method VARCHAR(50) NOT NULL DEFAULT 'efectivo_administrativo'
    CHECK (payment_method IN ('efectivo_administrativo', 'transferencia_verificada', 'otro_comprobado')),
  receipt_code VARCHAR(40) NOT NULL UNIQUE,
  notes TEXT,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_fine_payments_fine ON fine_payments(fine_id);
CREATE INDEX idx_fine_payments_reader ON fine_payments(reader_id);

-- ============================================================================
-- 9. NOTIFICACIONES, MOVIMIENTOS DE INVENTARIO Y AUDITORÍA
-- ============================================================================

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recipient_profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  reader_id UUID REFERENCES readers(id) ON DELETE CASCADE,
  type VARCHAR(40) NOT NULL
    CHECK (type IN ('prestamo_confirmado', 'devolucion_proxima', 'prestamo_vencido', 'reserva_disponible', 'reserva_por_expirar', 'multa_pendiente', 'sistema')),
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  email_status VARCHAR(30) NOT NULL DEFAULT 'pendiente_integracion'
    CHECK (email_status IN ('pendiente_integracion', 'enviado', 'error')),
  reference_type VARCHAR(40),
  reference_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_recipient ON notifications(recipient_profile_id, is_read);
CREATE INDEX idx_notifications_reader ON notifications(reader_id, is_read);

CREATE TABLE inventory_movements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  copy_id UUID NOT NULL REFERENCES book_copies(id) ON DELETE RESTRICT,
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE RESTRICT,
  movement_type VARCHAR(40) NOT NULL
    CHECK (movement_type IN ('adquisicion', 'prestamo', 'devolucion', 'reserva_asignada', 'reserva_liberada', 'reparacion', 'extravio', 'baja', 'ajuste')),
  previous_status VARCHAR(25),
  new_status VARCHAR(25) NOT NULL,
  reference_id UUID,
  notes TEXT,
  performed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_inventory_movements_copy ON inventory_movements(copy_id);
CREATE INDEX idx_inventory_movements_book ON inventory_movements(book_id);
CREATE INDEX idx_inventory_movements_created ON inventory_movements(created_at DESC);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  actor_role VARCHAR(30),
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id UUID,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);

-- ============================================================================
-- 10. TRIGGERS DE INTEGRIDAD, UPDATED_AT Y SEGURIDAD DE ROLES
-- ============================================================================

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_library_settings_updated_at BEFORE UPDATE ON library_settings FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_readers_updated_at BEFORE UPDATE ON readers FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_categories_updated_at BEFORE UPDATE ON categories FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_authors_updated_at BEFORE UPDATE ON authors FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_publishers_updated_at BEFORE UPDATE ON publishers FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_books_updated_at BEFORE UPDATE ON books FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_book_copies_updated_at BEFORE UPDATE ON book_copies FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_loans_updated_at BEFORE UPDATE ON loans FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_reservations_updated_at BEFORE UPDATE ON reservations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_fines_updated_at BEFORE UPDATE ON fines FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Impide eliminar físicamente un libro si tiene ejemplares con movimientos o préstamos
CREATE OR REPLACE FUNCTION prevent_book_hard_delete_with_history()
RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM loan_items WHERE book_id = OLD.id)
     OR EXISTS (SELECT 1 FROM inventory_movements WHERE book_id = OLD.id)
     OR EXISTS (SELECT 1 FROM reservations WHERE book_id = OLD.id) THEN
    RAISE EXCEPTION 'No se puede eliminar físicamente el libro porque posee historial de préstamos, reservas o movimientos. Utiliza desactivación lógica.';
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_prevent_book_delete
BEFORE DELETE ON books
FOR EACH ROW EXECUTE FUNCTION prevent_book_hard_delete_with_history();

-- Impide que un usuario no administrador cambie su propio rol o estado activo
CREATE OR REPLACE FUNCTION protect_profile_role_change()
RETURNS TRIGGER AS $$
DECLARE
  v_caller_role VARCHAR(30);
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT role_id INTO v_caller_role FROM profiles WHERE id = auth.uid();

  IF (NEW.role_id IS DISTINCT FROM OLD.role_id OR NEW.is_active IS DISTINCT FROM OLD.is_active)
     AND COALESCE(v_caller_role, '') <> 'admin' THEN
    RAISE EXCEPTION 'Solo un Administrador puede modificar roles o el estado de activación de las cuentas.';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER trg_protect_profile_role_change
BEFORE UPDATE ON profiles
FOR EACH ROW EXECUTE FUNCTION protect_profile_role_change();

-- Creación automática de perfil al registrarse en auth.users (SIEMPRE rol 'reader' por defecto)
CREATE OR REPLACE FUNCTION handle_new_auth_user()
RETURNS TRIGGER AS $$
DECLARE
  v_full_name TEXT;
BEGIN
  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    SPLIT_PART(NEW.email, '@', 1)
  );

  INSERT INTO public.profiles (id, role_id, full_name, email, is_active)
  VALUES (NEW.id, 'reader', v_full_name, LOWER(NEW.email), TRUE)
  ON CONFLICT (id) DO NOTHING;

  -- Si existe un lector previo con el mismo correo sin profile_id asignado, vincularlo
  UPDATE public.readers
  SET profile_id = NEW.id
  WHERE LOWER(email) = LOWER(NEW.email)
    AND profile_id IS NULL;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION handle_new_auth_user();

-- Datos base obligatorios de roles y configuración única
INSERT INTO roles (id, name, description) VALUES
  ('admin', 'Administrador', 'Acceso total al sistema, usuarios, seguridad y configuración de la biblioteca.'),
  ('librarian', 'Bibliotecario', 'Gestión operativa de catálogo, lectores, préstamos, devoluciones, reservas, multas y reportes.'),
  ('reader', 'Lector', 'Consulta del catálogo, préstamos personales, reservas y estado de multas.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO library_settings (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;
