# ARCHITECTURE.md — BiblioTech
## Arquitectura de Software y Separación de Capas

### 1. Principios Arquitectónicos

BiblioTech aplica una arquitectura en capas desacopladas sobre **Next.js 15 App Router** y **TypeScript en modo estricto**:

1. **Capa de Presentación (`src/app/` y `src/components/`)**:
   - Rutas agrupadas por contexto: `(auth)` autenticación pública, `(portal)` catálogo digital y cuenta de lector, `(admin)` consola de gestión protegida en servidor.
   - Formularios validados con `React Hook Form` + `Zod` (`@hookform/resolvers/zod`).
   - Visualización analítica con `Recharts` y exportación cliente en `PDF` (`jsPDF` + `jspdf-autotable`) y `Excel` (`xlsx`).
2. **Capa API y Seguridad (`src/app/api/` y `src/middleware.ts`)**:
   - Middleware de borde para redirección inmediata de rutas protegidas.
   - Cada Route Handler verifica la sesión en servidor (`getServerSession()`), valida permisos RBAC (`assertPermission()`) y valida el payload mediante esquemas Zod compartidos (`src/validators/schemas.ts`).
   - Manejo centralizado de errores (`src/lib/http/api.ts`) que traduce `DomainRuleError` y `ZodError` sin exponer trazas internas.
3. **Capa de Dominio (`src/domain/rules.ts`)**:
   - Funciones puras, deterministas y sin efectos secundarios para vencimientos, cálculo de retrasos, multas en centavos enteros (sin deriva de punto flotante), elegibilidad de préstamos, renovaciones, reservas, pagos y sanitización.
4. **Capa de Acceso a Datos / Repositorios (`src/repositories/`)**:
   - Interfaz contractual única `IBiblioRepository` (`src/repositories/types.ts`).
   - **Adaptador Supabase (`src/repositories/supabase/supabaseRepository.ts`)**: Conecta a Supabase PostgreSQL vía `@supabase/ssr` y delega las transacciones críticas a funciones RPC (`create_loan_tx`, `return_loan_tx`, `renew_loan_tx`, `register_fine_payment_tx`).
   - **Adaptador Local Persistente (`src/repositories/local/localRepository.ts`)**: Se activa automáticamente únicamente cuando no se han configurado credenciales reales de Supabase; persiste atómicamente en disco (`data/bibliotech.db.json`) con bloqueo mutex secuencial y lo muestra explícitamente en el encabezado de la aplicación.

---

### 2. Flujo de una Operación Crítica (Ej. Préstamo)

```mermaid
sequenceDiagram
  actor Staff as Bibliotecario
  participant UI as Next.js UI (RHF + Zod)
  participant API as POST /api/loans
  participant Auth as Server Session + RBAC
  participant Repo as Repository (Supabase RPC / Local Lock)
  participant DB as PostgreSQL / Storage

  Staff->>UI: Selecciona lector y ejemplar
  UI->>API: Envía JSON validado
  API->>Auth: Verifica sesión y permiso loans:manage
  Auth-->>API: Usuario autorizado
  API->>Repo: createLoan(input, actor)
  Repo->>DB: Bloquea lector y ejemplar (FOR UPDATE)
  DB-->>Repo: Valida estado, límite y disponibilidad
  Repo->>DB: Inserta préstamo, actualiza ejemplar a PRESTADO y registra audit_logs
  Repo-->>API: Préstamo creado
  API-->>UI: 201 Created + código de préstamo y vencimiento
```

---

### 3. Separación de Datos Demo y Producción

- Las migraciones (`supabase/migrations/0001`–`0004`) contienen exclusivamente estructura, roles/permisos base y parámetros iniciales de producción.
- Los datos de demostración (50 libros, 15 autores, 10 categorías, 75 ejemplares, 20 lectores, préstamos y reservas) residen exclusivamente en `supabase/seed/demo_seed.sql` y en `src/repositories/local/demoData.ts` controlados por la variable `BIBLIOTECH_SEED_DEMO_DATA`.
