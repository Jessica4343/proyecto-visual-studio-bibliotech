# BiblioGest — Sistema Web Integral de Gestión Bibliotecaria

**BiblioGest** es una aplicación web profesional para la administración integral de una biblioteca en **Ecuador** (Idioma: **Español**, Moneda: **USD**, Formato de fecha: **DD/MM/AAAA**, Zona horaria: **America/Guayaquil**).

Conecta un frontend moderno en React + TypeScript con una base de datos relacional **PostgreSQL** sobre **Supabase**, incluyendo autenticación real con Supabase Auth, políticas **Row Level Security (RLS)**, almacenamiento de portadas y logotipo en Supabase Storage, transacciones PL/pgSQL (`RPC`) y exportación de reportes/comprobantes a PDF, Excel y CSV.

---

## 1. Tecnologías Utilizadas

### Frontend
- **React 18** + **TypeScript 5.7** (modo estricto)
- **Vite 5.4**
- **Tailwind CSS 3.4** (paleta institucional azul oscuro `#0f2942`, azul claro `#0284c7`, blanco `#ffffff`)
- **React Router 6** (rutas públicas y rutas protegidas por rol)
- **Lucide React** (iconografía)
- **React Hook Form** + **Zod** (validación de cédula ecuatoriana Módulo 10, ISBN-10/ISBN-13, importes y fechas)
- **Recharts** (gráficos interactivos de Dashboard y Reportes)
- **jsPDF** + **jsPDF-AutoTable** (comprobantes de devolución, recibos de multas y reportes PDF)
- **SheetJS (`xlsx`)** (exportación a Excel `.xlsx` y `.csv`)

### Backend y Base de Datos
- **Supabase** (PostgreSQL + Supabase Auth + Supabase Storage)
- **19 tablas relacionales normalizadas** + vista calculada `books_with_availability`
- **Row Level Security (RLS)** y triggers de integridad
- **Procedimientos almacenados transaccionales (`RPC`)** en PL/pgSQL

---

## 2. Roles y Permisos (RBAC)

| Módulo / Capacidad | Administrador | Bibliotecario | Lector |
| :--- | :---: | :---: | :---: |
| Catálogo Público | Sí | Sí | Sí |
| Dashboard con métricas reales | Sí | Sí | No |
| Libros, Categorías, Autores, Editoriales | Sí | Sí | Solo lectura en Catálogo |
| Lectores (registro y gestión) | Sí | Sí | Solo su propia ficha |
| Préstamos | Sí | Sí | Solo ver los propios |
| Devoluciones y comprobantes | Sí | Sí | No |
| Reservas (cola FIFO) | Sí | Sí | Crear y cancelar las propias |
| Multas y pagos administrativos | Sí | Sí | Solo consultar las propias |
| Inventario de ejemplares y kárdex | Sí | Sí | No |
| Reportes (PDF, Excel, CSV) | Sí | Sí | No |
| Usuarios, roles y auditoría | Sí | **No** | **No** |
| Configuración de la biblioteca | Sí | **No** | **No** |

> La seguridad se aplica tanto en la interfaz como en las políticas RLS y funciones `SECURITY DEFINER` de PostgreSQL. Ningún visitante puede registrarse como Administrador ni un usuario puede modificar su propio rol.

---

## 3. Diagrama Entidad-Relación (PostgreSQL)

```mermaid
erDiagram
    ROLES ||--o{ PROFILES : "asigna"
    PROFILES ||--o| READERS : "vincula"
    CATEGORIES ||--o{ BOOKS : "clasifica"
    PUBLISHERS ||--o{ BOOKS : "publica"
    BOOKS ||--o{ BOOK_AUTHORS : "tiene"
    AUTHORS ||--o{ BOOK_AUTHORS : "participa"
    BOOKS ||--o{ BOOK_COPIES : "posee ejemplares"
    READERS ||--o{ LOANS : "solicita"
    PROFILES ||--o{ LOANS : "registra"
    LOANS ||--o{ LOAN_ITEMS : "incluye"
    BOOK_COPIES ||--o{ LOAN_ITEMS : "se presta"
    LOAN_ITEMS ||--o| RETURNS : "genera"
    READERS ||--o{ RESERVATIONS : "reserva"
    BOOKS ||--o{ RESERVATIONS : "es reservado"
    BOOK_COPIES ||--o{ RESERVATIONS : "se aparta"
    READERS ||--o{ FINES : "acumula"
    LOANS ||--o{ FINES : "origina"
    RETURNS ||--o{ FINES : "calcula"
    FINES ||--o{ FINE_PAYMENTS : "se abona"
    BOOK_COPIES ||--o{ INVENTORY_MOVEMENTS : "traza"
    PROFILES ||--o{ NOTIFICATIONS : "recibe"
    PROFILES ||--o{ AUDIT_LOGS : "audita"
```

---

## 4. Módulos del Sistema

1. **Catálogo Público (`/catalogo`)**: consulta abierta sin iniciar sesión (búsqueda por título/ISBN/autor, filtros, portadas, disponibilidad real calculada e información de la biblioteca).
2. **Autenticación y Perfil (`/login`, `/recuperar-clave`, `/actualizar-clave`, `/perfil`)**: inicio/cierre de sesión, registro exclusivo para lectores, recuperación y cambio de contraseña vía Supabase Auth.
3. **Dashboard (`/dashboard`)**: 9 indicadores reales desde PostgreSQL, gráficos mensuales/categoría/solicitudes, próximas devoluciones, alertas de vencidos y actividad reciente.
4. **Libros (`/libros`)**, **Categorías (`/categorias`)**, **Autores (`/autores`)**, **Editoriales (`/editoriales`)**: CRUD completo, relación N:M libro-autores, subida de portada a Storage y desactivación lógica.
5. **Lectores (`/lectores`)**: registro con validación de cédula ecuatoriana, historial de préstamos, multas y reservas.
6. **Inventario (`/inventario`)**: gestión por ejemplar físico (`copy_code`, código de barras, estado físico/operativo) y kárdex completo (`inventory_movements`).
7. **Préstamos (`/prestamos`)**: transacción ACID (`create_loan_transaction`) que valida lector activo, límite por tipo de lector y disponibilidad de ejemplares.
8. **Devoluciones (`/devoluciones`)**: cálculo automático de días de retraso y multa (`register_return_transaction`), reasignación automática a cola FIFO de reservas y comprobante PDF.
9. **Reservas (`/reservas`)**: cola FIFO por libro, prevención de duplicados, período de retiro configurable y expiración automática.
10. **Multas (`/multas`)**: multas por retraso/daño/extravío, pagos administrativos registrados por el bibliotecario (`fine_payments`) y comprobante interno PDF.
11. **Reportes (`/reportes`)**: 13 vistas reales filtrables por fecha, lector, libro y categoría con exportación a PDF, Excel y CSV.
12. **Notificaciones (`/notificaciones`)**: alertas internas en BD (sin simular correos cuando no hay proveedor SMTP configurado).
13. **Usuarios (`/usuarios`)** y **Configuración (`/configuracion`)**: administración de cuentas, auditoría y parámetros de biblioteca (exclusivo Administrador).

---

## 5. Requisitos e Instalación Local

- **Node.js** 18+ y **npm** 9+
- Cuenta y proyecto en **Supabase** (PostgreSQL + Auth + Storage)

```bash
# 1. Instalar dependencias
npm install

# 2. Copiar variables de entorno
cp .env.example .env
```

Configura `.env` con las credenciales públicas de tu proyecto Supabase (**nunca** incluyas la clave `service_role` en el frontend):

```env
VITE_SUPABASE_URL="https://tu-proyecto.supabase.co"
VITE_SUPABASE_ANON_KEY="tu-clave-publica-anon"
```

---

## 6. Configuración de Supabase (Migraciones y Datos de Prueba)

1. Abre el **SQL Editor** en tu proyecto de Supabase.
2. Ejecuta en orden:
   - `supabase/migrations/20261201000100_bibliogest_schema.sql`
   - `supabase/migrations/20261201000200_bibliogest_rls_and_rpcs.sql`
3. Carga los datos de prueba idempotentes (22 libros, 12 autores, 6 categorías, 5 editoriales, 45 ejemplares físicos, 12 lectores ficticios, reservas y movimientos):
   - `supabase/seed.sql`

### Creación del primer Administrador

Por seguridad, el registro público crea únicamente cuentas con rol `reader`. Para promover al primer Administrador:

1. Crea tu primer usuario desde **Authentication > Users** en Supabase (o regístrate desde `/login`).
2. Ejecuta en el SQL Editor de Supabase:

```sql
UPDATE public.profiles
SET role_id = 'admin', is_active = TRUE
WHERE email = 'tu-admin@biblioteca.ec';
```

---

## 7. Ejecución, Compilación y Pruebas

```bash
# Servidor de desarrollo
npm run dev

# Verificación de tipos TypeScript y compilación de producción
npm run build

# Ejecutar batería de pruebas (validadores, esquemas Zod, RBAC y estructura SQL)
npm test
```

---

## 8. Despliegue

1. Ejecuta `npm run build` para generar la carpeta `dist/`.
2. Despliega `dist/` en **Vercel**, **Netlify** o **Cloudflare Pages**, configurando las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` y las redirecciones SPA (`/* -> /index.html`).
3. En Supabase **Authentication > URL Configuration**, agrega tu dominio de producción en *Site URL* y *Redirect URLs* (incluyendo `/actualizar-clave`).

---

## 9. Solución de Problemas Comunes

- **Error de RLS o "permiso denegado"**: verifica que hayas ejecutado ambas migraciones en orden y que tu usuario tenga un registro activo en `public.profiles`.
- **Al crear usuarios desde `/usuarios` pide confirmar correo**: si no deseas verificación por correo en pruebas, desactiva *Confirm email* en *Authentication > Providers > Email* en Supabase.
- **Portadas o logotipo no cargan**: confirma que el bucket `bibliogest-media` exista y sea público en Supabase Storage (creado automáticamente en la migración 02).
