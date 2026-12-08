# DATABASE.md — BiblioTech
## Modelo Relacional, Migraciones, RLS y Transacciones PostgreSQL

### 1. Diseño Normalizado (20 Tablas)

El esquema de base de datos está definido en [`supabase/migrations/0001_schema.sql`](supabase/migrations/0001_schema.sql) siguiendo Tercera Forma Normal (3FN), integridad referencial estricta y preservación histórica (`ON DELETE RESTRICT` en tablas históricas).

| Módulo | Tablas | Claves y Restricciones Destacadas |
| :--- | :--- | :--- |
| **RBAC y Perfiles** | `roles`, `permissions`, `role_permissions`, `profiles` | `roles.code` CHECK (`ADMINISTRADOR`, `BIBLIOTECARIO`, `LECTOR`); `profiles.id` FK a `auth.users(id)`; `profiles.email` UNIQUE. |
| **Catálogo** | `categories`, `authors`, `books`, `book_authors`, `copies` | `books.isbn` UNIQUE; `book_authors` relación N:M; `copies.code` UNIQUE y CHECK de estados (`DISPONIBLE`, `PRESTADO`, `RESERVADO`, `MANTENIMIENTO`, `PERDIDO`). |
| **Lectores** | `readers` | `document_id` UNIQUE, `email` UNIQUE, `status` CHECK (`ACTIVO`, `SUSPENDIDO`). |
| **Circulación** | `loans`, `loan_details`, `loan_renewals` | `loans.loan_code` UNIQUE, CHECK `due_date >= loan_date`, `renewal_count >= 0`; historial de renovaciones inmutable. |
| **Reservas** | `reservations`, `reservation_queue` | Índice único parcial `uq_active_reader_book_reservation` que impide reservas activas duplicadas del mismo lector para el mismo libro; prioridad FIFO en `reservation_queue`. |
| **Multas y Pagos** | `fines`, `payments` | Montos estrictamente `NUMERIC(10, 2)` (nunca `FLOAT`); CHECK `paid_amount <= amount`; `payments.receipt_number` UNIQUE. |
| **Operación** | `notifications`, `audit_logs`, `system_settings` | `audit_logs` con JSONB de metadatos; `system_settings` tipado (`INTEGER`, `DECIMAL`, `STRING`, `BOOLEAN`). |

---

### 2. Diagrama Entidad-Relación (Resumen)

```mermaid
erDiagram
  roles ||--o{ profiles : asigna
  roles ||--o{ role_permissions : contiene
  permissions ||--o{ role_permissions : otorga
  categories ||--o{ books : clasifica
  books ||--o{ book_authors : tiene
  authors ||--o{ book_authors : escribe
  books ||--o{ copies : posee
  profiles ||--o| readers : vincula
  readers ||--o{ loans : solicita
  loans ||--o{ loan_details : incluye
  copies ||--o{ loan_details : prestado_en
  loans ||--o{ loan_renewals : extiende
  readers ||--o{ reservations : realiza
  books ||--o{ reservations : reservado_por
  reservations ||--o| reservation_queue : ordena
  loans ||--o{ fines : genera
  fines ||--o{ payments : liquida
```

---

### 3. Funciones Transaccionales con Bloqueo (`0003_functions_transactions.sql`)

Para impedir condiciones de carrera (por ejemplo, dos bibliotecarios intentando prestar el mismo ejemplar simultáneamente), todas las operaciones críticas utilizan funciones PostgreSQL con bloqueo pesimista `SELECT ... FOR UPDATE`:

1. `public.create_loan_tx(...)`: Bloquea fila del lector y del ejemplar, valida estado `ACTIVO`, estado `DISPONIBLE` y límite `max_active_loans_per_reader`, inserta `loans` + `loan_details`, actualiza ejemplar a `PRESTADO` y registra en `audit_logs`.
2. `public.return_loan_tx(...)`: Bloquea préstamo y ejemplar, impide devolución duplicada, calcula días de retraso y multa exacta `NUMERIC(10,2)`, atiende automáticamente la siguiente reserva en `reservation_queue` marcando el ejemplar `RESERVADO` y creando una notificación, o devuelve el ejemplar a `DISPONIBLE`.
3. `public.renew_loan_tx(...)`: Bloquea préstamo, valida estado activo no vencido, verifica `max_renewals_per_loan` y ausencia de reservas pendientes de otros lectores, extiende vencimiento y guarda el registro en `loan_renewals`.
4. `public.register_fine_payment_tx(...)`: Bloquea multa, valida monto `> 0` y `<= saldo`, inserta pago con número de comprobante único y actualiza `paid_amount` y estado (`PARCIAL`/`PAGADA`).

---

### 4. Políticas Row Level Security (`0002_rls_policies.sql`)

RLS está habilitado en las 20 tablas. Las funciones `SECURITY DEFINER` (`current_user_role()`, `is_staff()`, `is_admin()`, `current_reader_id()`) garantizan que:
- El catálogo (`books`, `authors`, `categories`, `copies`) es legible públicamente pero solo modificable por `ADMINISTRADOR` y `BIBLIOTECARIO`.
- Un `LECTOR` solo puede consultar su propio registro en `readers`, `loans`, `reservations`, `fines`, `payments` y `notifications`.
- Solo `ADMINISTRADOR` puede leer `audit_logs` y modificar `system_settings`.

---

### 5. Orden de Ejecución de Scripts SQL en Supabase

1. `supabase/migrations/0001_schema.sql`
2. `supabase/migrations/0002_rls_policies.sql`
3. `supabase/migrations/0003_functions_transactions.sql`
4. `supabase/migrations/0004_storage.sql`
5. *(Opcional solo en entornos de demostración)* `supabase/seed/demo_seed.sql`
