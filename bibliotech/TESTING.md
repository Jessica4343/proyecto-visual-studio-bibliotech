# TESTING.md — BiblioTech
## Estrategia de Pruebas y Resultados Ejecutados

### 1. Resumen de Verificación Ejecutada

Todas las verificaciones de calidad y pruebas listadas a continuación fueron **ejecutadas realmente** sobre el código fuente en `c:\Users\kevin\OneDrive\Documents\Proyecto de visual Studio\bibliotech`:

| Verificación | Comando | Resultado | Cobertura |
| :--- | :--- | :--- | :--- |
| TypeScript Estricto | `npx tsc --noEmit` | **APROBADO (0 errores)** | Todo `src/` y `tests/` en modo `strict: true` |
| Análisis Estático ESLint | `npm run lint` | **APROBADO (0 errores, 0 advertencias)** | Next.js Core Web Vitals + TypeScript |
| Pruebas Unitarias | `npm run test:unit` (Vitest) | **14 / 14 APROBADAS** | Validadores Zod, vencimientos, multas exactas en centavos, renovaciones, reservas, sanitización, RBAC |
| Pruebas de Integración y Negativas | `npm run test:integration` (Vitest) | **12 / 12 APROBADAS** | Persistencia en disco, semillas demo (50 libros, 15 autores, 10 categorías, 75 ejemplares, 20 lectores), CRUD, ciclo completo de préstamo/renovación/devolución/cola/pago y 9 escenarios negativos |
| Compilación de Producción | `npm run build` | **APROBADO (41/41 rutas)** | Next.js 15 App Router + Middleware |
| Pruebas End-to-End | `npm run test:e2e` (Playwright) | **6 / 6 APROBADAS (24.5s)** | 3 flujos en `desktop-chromium` + 3 flujos en `mobile-chromium` (Pixel 7) |

---

### 2. Matriz de Pruebas Negativas Verificadas

| # | Escenario Negativo | Resultado Esperado | Verificado en |
| :--- | :--- | :--- | :--- |
| 1 | ISBN duplicado | Rechazo `409 DUPLICATE_ISBN` | `tests/integration/workflows-and-negative.test.ts` |
| 2 | Correo electrónico o documento duplicado | Rechazo `409 DUPLICATE_EMAIL` / `DUPLICATE_DOCUMENT` | `tests/integration/workflows-and-negative.test.ts` |
| 3 | Préstamo sin ejemplar disponible (`PRESTADO`, `MANTENIMIENTO`) | Rechazo `409 COPY_NOT_AVAILABLE` | `tests/unit/` y `tests/integration/` |
| 4 | Préstamo a lector suspendido | Rechazo `409 READER_SUSPENDED` | `tests/unit/` y `tests/integration/` |
| 5 | Devolución duplicada | Rechazo `409 LOAN_ALREADY_RETURNED` | `tests/integration/` |
| 6 | Renovación no permitida (vencido, límite o reserva en cola) | Rechazo `409` (`LOAN_OVERDUE` / `PENDING_RESERVATION_CONFLICT`) | `tests/unit/` y `tests/integration/` |
| 7 | Reserva duplicada del mismo lector para el mismo libro | Rechazo `409 DUPLICATE_RESERVATION` | `tests/unit/` y `tests/integration/` |
| 8 | Acceso de lector a funciones administrativas (`/dashboard`, `/api/readers`) | Redirección a `/catalogo` y HTTP `403 Forbidden` | `tests/unit/`, `tests/integration/` y `tests/e2e/bibliotech.spec.ts` |
| 9 | Intentos de acceso sin autenticación (`/dashboard`, `/api/readers`) | Redirección a `/login` y HTTP `401 Unauthorized` | `tests/unit/`, `tests/integration/` y `tests/e2e/bibliotech.spec.ts` |

---

### 3. Persistencia Verificada Tras Cierre de Sesión
La prueba E2E `3. Flujo completo de Administrador` (ejecutada en escritorio y móvil):
1. Inicia sesión como Administrador.
2. Registra un libro nuevo con título e ISBN únicos.
3. Cierra sesión mediante `POST /api/auth/logout`.
4. Inicia sesión nuevamente en `/login`.
5. Busca el libro recién creado en `/libros` y confirma que persiste íntegro.

---

### 4. Alcance y Limitación Externa Documentada
- Las pruebas de integración y End-to-End se ejecutaron sobre el **Adaptador Local Persistente** (`data/bibliotech.*.db.json`) debido a que el entorno local de evaluación no cuenta aún con credenciales activas de un proyecto Supabase externo en `.env.local`.
- Los scripts PostgreSQL (`supabase/migrations/0001_schema.sql` a `0004_storage.sql` y `supabase/seed/demo_seed.sql`) y el adaptador `SupabaseRepository` están completamente implementados y listos para conectarse en cuanto se configuren `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
