# BiblioTech — Sistema Integral de Gestión Bibliotecaria

Aplicación web profesional desarrollada con **Next.js 15 App Router**, **TypeScript (modo estricto)**, **Tailwind CSS**, **Supabase (PostgreSQL, Auth y Storage)**, **React Hook Form**, **Zod**, **Recharts**, **Vitest** y **Playwright**.

---

## Características Principales

- **Identidad Visual Profesional:** Paleta institucional (`#142B4A`, `#2563EB`, `#38BDF8`, `#F5F7FB`, `#FFFFFF`, `#172033`), sidebar adaptable a escritorio y móvil, buscador global, modales accesibles, notificaciones toast y estados de carga/vacío/error.
- **Autenticación y Control de Acceso (RBAC + RLS):**
  - Roles: `ADMINISTRADOR`, `BIBLIOTECARIO`, `LECTOR`.
  - Inicio de sesión, registro de lectores, recuperación de contraseña, cierre de sesión y verificación de correo configurable.
  - Permisos verificados en servidor (Middleware + Server Layouts + Route Handlers) y políticas RLS en PostgreSQL.
- **Gestión del Catálogo:** CRUD completo de libros (múltiples autores, portada, búsqueda, filtros, ordenación, paginación), autores, categorías (protegidas contra borrado con dependencias) y ejemplares individuales con código único y estados operativos.
- **Gestión de Lectores:** Registro con validación de documento y correo únicos, activación/suspensión, aislamiento estricto de privacidad entre lectores e historial consolidado.
- **Circulación Transaccional:** Préstamos, devoluciones (cálculo automático de retraso y multa + asignación automática al siguiente lector en cola de reserva) y renovaciones con validaciones estrictas.
- **Reservas y Cola de Espera:** Prioridad FIFO por libro, control de duplicados y notificaciones al lector.
- **Multas y Pagos Administrativos:** Precisión exacta `NUMERIC(10,2)` en SQL y centavos enteros en TypeScript; cobros confirmados exclusivamente por personal autorizado con comprobantes descargables en PDF.
- **Dashboard y Reportes:** 9 tarjetas KPI, 5 gráficos interactivos (Recharts) y 6 reportes (Inventario, Préstamos, Devoluciones, Lectores, Multas y Reservas) con filtros por fecha y exportación a **PDF** y **Excel (.xlsx)**.
- **Portal Digital de Lectores (`/catalogo` y `/mi-cuenta`):** Búsqueda rápida, disponibilidad en vivo, reservas en línea, historial personal y notificaciones.

---

## Inicio Rápido

```bash
cd "C:\Users\kevin\OneDrive\Documents\Proyecto de visual Studio\bibliotech"
npm install
npm run dev
```

Abra `http://localhost:3000`.

> **Nota transparente sobre Supabase:** Mientras no se configuren credenciales reales (`NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`) en `.env.local`, BiblioTech opera en **Modo Local Persistente** (almacenamiento en disco `data/bibliotech.db.json`) y muestra una insignia explícita en la barra superior. Al configurar Supabase y ejecutar las migraciones de `supabase/migrations/`, la aplicación utiliza automáticamente Supabase PostgreSQL, Auth y Storage.

### Cuentas Administrativas (Configuración Segura)
Las credenciales de Administrador y Bibliotecario se configuran exclusivamente en el archivo privado `.env.local` (ignorado por Git) mediante `BIBLIOTECH_ADMIN_EMAIL`, `BIBLIOTECH_ADMIN_PASSWORD`, `BIBLIOTECH_LIBRARIAN_EMAIL` y `BIBLIOTECH_LIBRARIAN_PASSWORD`. Los lectores crean su propia cuenta desde `/registro`.

---

## Documentación del Proyecto

1. [PROJECT_PLAN.md](PROJECT_PLAN.md) — Análisis inicial, arquitectura y plan por fases.
2. [DATABASE.md](DATABASE.md) — Esquema normalizado de 20 tablas, RLS y funciones transaccionales.
3. [ARCHITECTURE.md](ARCHITECTURE.md) — Capas del sistema y flujos críticos.
4. [SECURITY.md](SECURITY.md) — Controles de seguridad, sesiones, RBAC y privacidad.
5. [TESTING.md](TESTING.md) — Suite de pruebas unitarias, integración, negativas y E2E ejecutadas.
6. [MANUAL_USUARIO.md](MANUAL_USUARIO.md) — Guía operativa por rol.
7. [MANUAL_TECNICO.md](MANUAL_TECNICO.md) — Instalación, configuración de Supabase y despliegue.
8. [.env.example](.env.example) — Plantilla de variables de entorno.
