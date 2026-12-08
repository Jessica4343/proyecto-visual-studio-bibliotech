# PROJECT_PLAN.md — BiblioTech
## Plan Maestro de Arquitectura e Implementación

### 1. Inspección Inicial del Entorno
- **Carpeta destino:** `C:\Users\kevin\OneDrive\Documents\Proyecto de visual Studio\bibliotech`
- **Archivos preexistentes verificados:** Existe un proyecto independiente previo en `..\biblio-gest` (basado en Vite + React). Se respeta íntegramente y no se modifica ni elimina ningún archivo de dicho proyecto.
- **Entorno local detectado:** Node.js `v26.13.0`, npm `11.20.0`, Windows PowerShell (invocación vía `npm.cmd` / `npx.cmd` debido a política de ejecución de scripts `.ps1`).

---

### 2. Arquitectura General del Sistema

BiblioTech se diseña bajo una arquitectura modular en capas sobre **Next.js App Router + TypeScript (strict)** con separación estricta de responsabilidades:

```text
bibliotech/
├── supabase/
│   ├── migrations/
│   │   ├── 0001_schema.sql                  # 20 tablas normalizadas, PK/FK/CHECK/UNIQUE/INDEX, NUMERIC(10,2)
│   │   ├── 0002_rls_policies.sql            # Políticas RLS estrictas por rol y propiedad
│   │   ├── 0003_functions_transactions.sql  # Funciones RPC transaccionales con SELECT FOR UPDATE
│   │   └── 0004_storage.sql                 # Bucket book-covers y políticas de acceso
│   └── seed/
│       └── demo_seed.sql                    # Datos de demostración reproducibles (separados de producción)
├── src/
│   ├── app/                                 # Capa de presentación (Next.js App Router) + Route Handlers API
│   │   ├── (auth)/                          # login, registro, recuperar-contrasena
│   │   ├── (portal)/                        # catalogo, mi-cuenta (Portal del Lector)
│   │   ├── (admin)/                         # dashboard, libros, autores, categorias, ejemplares, lectores,
│   │   │                                    # prestamos, reservas, multas, reportes, auditoria, configuracion
│   │   └── api/                             # Endpoints REST seguros (validación Zod + RBAC en servidor)
│   ├── components/                          # Componentes UI reutilizables, layout, modales, tablas, gráficos
│   ├── domain/                              # Reglas de negocio puras (vencimientos, multas, renovaciones, reservas)
│   ├── validators/                          # Esquemas Zod compartidos (frontend y backend)
│   ├── lib/
│   │   ├── auth/                            # Gestión de sesiones seguras (Supabase Auth + Local HMAC/scrypt)
│   │   ├── rbac/                            # Matriz de roles y permisos verificados en servidor
│   │   ├── supabase/                        # Clientes browser/server/admin (@supabase/ssr)
│   │   └── export/                          # Generadores de PDF (jsPDF), Excel (XLSX) y comprobantes
│   ├── repositories/                        # Capa de acceso a datos desacoplada
│   │   ├── types.ts                         # Interfaces de repositorio
│   │   ├── supabase/                        # Implementación PostgreSQL + RPC + Storage
│   │   └── local/                           # Almacenamiento persistente local con bloqueo transaccional
│   └── services/                            # Orquestación de casos de uso y auditoría
├── tests/
│   ├── unit/                                # Pruebas unitarias (Vitest)
│   ├── integration/                         # Pruebas de integración y negativas (Vitest)
│   └── e2e/                                 # Pruebas End-to-End (Playwright: escritorio y móvil)
└── docs (*.md)                              # Documentación técnica y de usuario completa
```

---

### 3. Entidades y Relaciones (20 Tablas Mínimas)

1. `roles` — Roles del sistema (`ADMINISTRADOR`, `BIBLIOTECARIO`, `LECTOR`).
2. `permissions` — Catálogo granular de permisos (`catalog:write`, `loans:manage`, `fines:collect`, etc.).
3. `role_permissions` — Tabla pivote N:M entre roles y permisos.
4. `profiles` — Perfil extendido vinculado a usuarios autenticados y su `role_id`.
5. `categories` — Categorías temáticas únicas para clasificación de libros.
6. `authors` — Catálogo de autores con biografía y nacionalidad.
7. `books` — Títulos bibliográficos con `isbn` único, portada, sinopsis y `category_id`.
8. `book_authors` — Relación N:M entre libros y múltiples autores.
9. `copies` — Ejemplares físicos con `code` único, `status`, ubicación, fecha de adquisición y notas.
10. `readers` — Lectores con documento de identidad y correo únicos, estado (`ACTIVO`/`SUSPENDIDO`), vínculo opcional a `profile_id`.
11. `loans` — Cabecera de préstamo (lector, responsable, fechas, estado, contador de renovaciones).
12. `loan_details` — Detalle de préstamo vinculado al ejemplar (`copy_id`) y condición física.
13. `loan_renewals` — Historial inmutable de renovaciones por préstamo.
14. `reservations` — Reservas de libros con estados (`PENDIENTE`, `DISPONIBLE_RETIRO`, `COMPLETADA`, `CANCELADA`, `VENCIDA`).
15. `reservation_queue` — Cola de espera priorizada por libro con posición y marcas de tiempo.
16. `fines` — Multas calculadas con `NUMERIC(10,2)`, días de retraso y saldo pendiente.
17. `payments` — Pagos administrativos confirmados por personal autorizado (`NUMERIC(10,2)` y número de comprobante).
18. `notifications` — Notificaciones para lectores (disponibilidad de reserva, vencimientos, multas).
19. `audit_logs` — Bitácora inmutable de acciones críticas (actor, entidad, acción, metadatos, IP/timestamp).
20. `system_settings` — Parámetros configurables (días de préstamo, límite de préstamos simultáneos, límite de renovaciones, tarifa diaria de multa, días de vigencia de reserva).

**Integridad Referencial:** Ninguna tabla histórica (`loans`, `loan_details`, `loan_renewals`, `fines`, `payments`, `audit_logs`) utiliza `ON DELETE CASCADE`; se emplea `ON DELETE RESTRICT` para preservar trazabilidad completa.

---

### 4. Riesgos Técnicos y Mitigaciones

| Riesgo | Impacto | Mitigación |
| :--- | :--- | :--- |
| Préstamo concurrente del mismo ejemplar | Crítico | Transacciones PostgreSQL con `SELECT ... FOR UPDATE` y bloqueo secuencial en adaptador local. |
| Escalación de privilegios manipulando cliente | Crítico | Verificación de sesión y permisos exclusivamente en servidor (Middleware + Route Handlers + RLS). |
| Errores de precisión en montos monetarios | Alto | Tipo `NUMERIC(10,2)` en PostgreSQL y aritmética exacta en centavos enteros en TypeScript. |
| Eliminación accidental con pérdida de historial | Alto | `ON DELETE RESTRICT`, validación previa de dependencias y confirmación explícita en UI. |
| Ausencia temporal de credenciales Supabase en entorno local | Medio | Adaptador dual con detección explícita de entorno; banner transparente en UI y documentación clara sin simular conexiones inexistentes. |
| Exposición de datos personales entre lectores | Crítico | Políticas RLS por `auth.uid()` y filtrado estricto por identidad de sesión en endpoints de lector. |

---

### 5. Fases de Implementación y Criterios de Verificación

- **Fase 1:** Análisis, plan maestro (`PROJECT_PLAN.md`) y creación de estructura base.
- **Fase 2:** Inicialización de Next.js App Router, TypeScript strict, Tailwind CSS, ESLint, Vitest y Playwright.
- **Fase 3:** Scripts SQL versionados (`0001`–`0004`), políticas RLS, funciones transaccionales y `demo_seed.sql` (50 libros, 15 autores, 10 categorías, 75 ejemplares, 20 lectores).
- **Fase 4:** Capa de dominio pura, validadores Zod, RBAC, autenticación/sesiones seguras y repositorios (Supabase + Local persistente).
- **Fase 5:** Route Handlers API completos con sanitización, autorización por rol, auditoría y subida de portadas.
- **Fase 6:** Interfaz administrativa BiblioTech (identidad visual `#142B4A`/`#2563EB`/`#38BDF8`, dashboard KPI + 5 gráficos Recharts, CRUD completo de catálogo/autores/categorías/ejemplares/lectores, circulación, reservas, multas/pagos con comprobante PDF, 6 reportes con exportación PDF/Excel, auditoría y configuración).
- **Fase 7:** Portal digital independiente para lectores (`/catalogo` y `/mi-cuenta`) con búsqueda, filtros, disponibilidad en vivo, reservas, historial y notificaciones.
- **Fase 8:** Suite de pruebas unitarias, integración, negativas y E2E con Playwright (escritorio y móvil), verificación de persistencia tras cerrar sesión, `lint`, `tsc --noEmit`, `test` y `build`.
- **Fase 9:** Documentación completa (`README.md`, `DATABASE.md`, `ARCHITECTURE.md`, `SECURITY.md`, `TESTING.md`, `MANUAL_USUARIO.md`, `MANUAL_TECNICO.md`, `.env.example`).
