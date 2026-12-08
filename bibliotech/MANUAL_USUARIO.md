# MANUAL_USUARIO.md — BiblioTech
## Guía de Operación para Administradores, Bibliotecarios y Lectores

### 1. Acceso al Sistema
1. Ingrese a `/login`.
2. Introduzca su correo electrónico y contraseña.
   - En **Modo Local Persistente** (para demostración y evaluación inmediata):
     - **Administrador:** `admin@bibliotech.edu` / `Admin1234!`
     - **Bibliotecario:** `bibliotecario@bibliotech.edu` / `Biblio1234!`
     - **Lector demo:** `ana.paredes@demo.bibliotech.local` / `Lector1234!`
3. Si es un lector nuevo, utilice **Registrarme como lector** (`/registro`) para crear su cuenta.
4. Si olvidó su clave, acceda a **¿Olvidaste tu contraseña?** (`/recuperar-contrasena`).

---

### 2. Módulos del Panel Administrativo (Administrador y Bibliotecario)

- **Dashboard (`/dashboard`):** Muestra 9 indicadores clave (títulos, ejemplares, disponibles, prestados, lectores activos, préstamos actuales, vencidos, reservas y multas pendientes) y 5 gráficos interactivos (préstamos por mes, categorías más consultadas, libros más prestados, evolución de lectores y puntualidad en devoluciones).
- **Libros (`/libros`):** Permite crear, editar, buscar, filtrar por categoría, ordenar, paginar, asociar múltiples autores, subir portadas (JPG/PNG/WEBP) y eliminar con confirmación (solo si no posee ejemplares o reservas históricas).
- **Ejemplares (`/ejemplares`):** Gestiona cada copia física con código único (`BT-XXXXX`), estado (`Disponible`, `Prestado`, `Reservado`, `En mantenimiento`, `Perdido`), ubicación y fecha de adquisición.
- **Autores (`/autores`) y Categorías (`/categorias`):** Mantenimiento completo; no se permite eliminar categorías o autores que tengan libros vinculados.
- **Lectores (`/lectores`):** Registro con validación de documento y correo únicos, activación/suspensión inmediata y consulta del historial completo (préstamos, reservas y multas).
- **Préstamos y Devoluciones (`/prestamos`):**
  - *Nuevo préstamo:* Seleccione lector activo y ejemplar disponible. El vencimiento se calcula automáticamente según la configuración.
  - *Devolución:* Registra la entrega real, calcula automáticamente retraso y multa si corresponde, y asigna el ejemplar al siguiente lector en cola de reserva si existe.
  - *Renovación:* Extiende el vencimiento siempre que el préstamo esté vigente, no supere el límite de renovaciones y no existan reservas en espera de otros lectores.
- **Reservas (`/reservas`):** Controla solicitudes activas, prioridad en cola de espera y cancelaciones.
- **Multas y Pagos (`/multas`):** Muestra saldos exactos y permite registrar pagos administrativos presenciales (efectivo, transferencia verificada o POS) generando un comprobante oficial descargable en PDF.
- **Reportes (`/reportes`):** Genera reportes de Inventario, Préstamos, Devoluciones, Lectores, Multas y Reservas con filtro por rango de fechas y exportación directa a **PDF** y **Excel (.xlsx)**.
- **Auditoría (`/auditoria`) y Configuración (`/configuracion`) *(Solo Administrador)*:** Bitácora de operaciones críticas y ajuste de parámetros globales (días de préstamo, límite simultáneo, tarifa diaria de multa, etc.).

---

### 3. Portal Digital de Lectores (`/catalogo` y `/mi-cuenta`)
- Explore el acervo completo por título, autor, categoría o disponibilidad en tiempo real.
- Abra el detalle de cualquier libro para leer su sinopsis, datos bibliográficos y solicitar una reserva en línea.
- En **Mi Cuenta (`/mi-cuenta`)**, consulte sus préstamos activos e históricos, cancele sus propias reservas, revise su estado de multas y marque sus notificaciones como leídas.
