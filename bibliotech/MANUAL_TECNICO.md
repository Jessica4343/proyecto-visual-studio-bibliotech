# MANUAL_TECNICO.md — BiblioTech
## Guía de Instalación, Configuración de Supabase, Operación y Despliegue

### 1. Requisitos del Entorno
- Node.js 20+ (verificado en Node.js v26.13.0)
- npm 10+ (en Windows con política restringida de PowerShell, usar `npm.cmd` y `npx.cmd`)
- Cuenta/proyecto de Supabase (opcional para modo producción en nube)

---

### 2. Instalación Local
```bash
cd "C:\Users\kevin\OneDrive\Documents\Proyecto de visual Studio\bibliotech"
npm install
cp .env.example .env.local
```

---

### 3. Configuración de Supabase (PostgreSQL, Auth y Storage)
1. Cree un proyecto en [supabase.com](https://supabase.com).
2. Abra **SQL Editor** y ejecute en orden estricto:
   1. `supabase/migrations/0001_schema.sql`
   2. `supabase/migrations/0002_rls_policies.sql`
   3. `supabase/migrations/0003_functions_transactions.sql`
   4. `supabase/migrations/0004_storage.sql`
   5. *(Solo para entorno demo)* `supabase/seed/demo_seed.sql`
3. En **Project Settings → API**, copie la URL del proyecto y la clave `anon public` en `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL="https://su-proyecto.supabase.co"
   NEXT_PUBLIC_SUPABASE_ANON_KEY="su-clave-anon"
   NEXT_PUBLIC_EMAIL_VERIFICATION_ENABLED="true"
   ```
4. Para promocionar un usuario registrado a `ADMINISTRADOR` o `BIBLIOTECARIO`, actualice su `role_id` en `public.profiles` usando el SQL Editor de Supabase.
5. Si no configura credenciales de Supabase, BiblioTech arranca automáticamente en **Modo Local Persistente** (almacenando los datos en `data/bibliotech.db.json`) y muestra una insignia explícita en la barra superior.

---

### 4. Comandos Principales (`package.json`)
| Comando | Descripción |
| :--- | :--- |
| `npm run dev` | Inicia el servidor de desarrollo en `http://localhost:3000` |
| `npm run lint` | Ejecuta validación ESLint (`next lint`) |
| `npm run typecheck` | Ejecuta verificación estricta TypeScript (`tsc --noEmit`) |
| `npm run test` | Ejecuta todas las pruebas unitarias, integración y negativas (Vitest) |
| `npm run build` | Compila la aplicación optimizada de producción |
| `npm run start` | Inicia el servidor de producción |
| `npm run test:e2e` | Ejecuta pruebas End-to-End con Playwright (escritorio y móvil) |
| `npm run db:reset-local` | Reinicia la base de datos persistente local |

---

### 5. Despliegue en Producción (Vercel + Supabase)
1. Suba el repositorio a GitHub/GitLab (verificando que `.env.local` y `data/` estén ignorados por `.gitignore`).
2. Importe el proyecto en Vercel y configure las variables de entorno de `.env.example` (con `BIBLIOTECH_SEED_DEMO_DATA="false"`).
3. Configure en Supabase Authentication → URL Configuration el dominio productivo como Site URL y Redirect URL.
4. Ejecute el build en Vercel; las cabeceras de seguridad HTTP se aplican automáticamente desde `next.config.ts`.
