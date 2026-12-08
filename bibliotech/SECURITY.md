# SECURITY.md — BiblioTech
## Controles de Seguridad Informática

### 1. Autenticación y Sesiones
- **Modo Supabase:** Autenticación gestionada por Supabase Auth (`@supabase/ssr`) con cookies seguras, soporte para recuperación de contraseña (`resetPasswordForEmail`) y verificación de correo configurable (`NEXT_PUBLIC_EMAIL_VERIFICATION_ENABLED`).
- **Modo Local Persistente:** Contraseñas almacenadas con `crypto.scryptSync` + sal aleatoria de 16 bytes y verificación en tiempo constante (`crypto.timingSafeEqual`). Sesiones firmadas con `HMAC-SHA256` almacenadas en cookie `HttpOnly`, `SameSite=Lax`.
- **Anti-enumeración:** El endpoint `/api/auth/recover` responde con un mensaje neutro independientemente de si el correo existe o no.

---

### 2. Autorización y Control de Acceso (RBAC + RLS)
- **Nunca se confía en el rol enviado desde el navegador:** Cada Route Handler y Server Layout resuelve el usuario y su rol en el servidor consultando la base de datos (`profiles` + `roles`).
- **Matriz de permisos (`src/lib/rbac/permissions.ts`):**
  - `ADMINISTRADOR`: Acceso total, incluyendo `audit:view` y `settings:manage`.
  - `BIBLIOTECARIO`: Gestión de catálogo, ejemplares, lectores, circulación, reservas, cobro administrativo de multas y reportes; bloqueado de `audit:view` y `settings:manage`.
  - `LECTOR`: Solo consulta del catálogo y gestión de sus propias reservas/historial; bloqueado con `403 Forbidden` en cualquier endpoint administrativo y redirigido fuera de `/dashboard` en el layout de servidor.
- **Aislamiento de privacidad entre lectores:** Tanto en políticas PostgreSQL RLS (`reader_id = public.current_reader_id()`) como en los endpoints `/api/readers/[id]`, `/api/loans`, `/api/reservations`, `/api/fines` y `/api/payments`, un lector jamás puede acceder a información personal de otro lector.

---

### 3. Integridad, Validación y Protección de Datos
- **Validación doble:** Esquemas `Zod` ejecutados tanto en formularios cliente como en todos los Route Handlers de servidor.
- **Sanitización:** `sanitizeText()` elimina caracteres de control y etiquetas HTML peligrosas antes de persistir.
- **Protección contra inyección SQL:** Consultas parametrizadas vía cliente oficial de Supabase y funciones PL/pgSQL con parámetros tipados.
- **Subida segura de portadas (`/api/books/upload-cover`):** Restringida a personal con permiso `catalog:write`, validación estricta de tipo MIME (`image/jpeg`, `image/png`, `image/webp`) y límite máximo de `3 MB`.
- **Integridad financiera:** Los pagos de multas jamás se simulan como pasarelas bancarias; únicamente personal con `fines:collect` puede confirmar un pago administrativo y emitir comprobante.
- **Cabeceras de seguridad HTTP (`next.config.ts`):** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, y `poweredByHeader: false`.
- **Gestión de secretos:** `SUPABASE_SERVICE_ROLE_KEY` y `BIBLIOTECH_SESSION_SECRET` no tienen prefijo `NEXT_PUBLIC_` y nunca se exponen en el bundle del navegador.
