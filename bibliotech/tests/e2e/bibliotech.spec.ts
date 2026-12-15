import { test, expect, type Page } from '@playwright/test';

async function loginAs(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.getByRole('button', { name: /Iniciar sesión/i }).click();
}

test.describe('BiblioTech — Suite End-to-End Integral', () => {
  test('1. Bloquea acceso sin autenticación a raíz, catálogo, rutas administrativas y API', async ({
    page,
    request,
  }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login/);

    await page.goto('/catalogo');
    await expect(page).toHaveURL(/\/login/);

    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);

    const readersApi = await request.get('/api/readers');
    expect(readersApi.status()).toBe(401);

    const booksApi = await request.get('/api/books');
    expect(booksApi.status()).toBe(401);

    // Verifica que /registro filtra en vivo solo letras en nombre y solo números en documento/teléfono
    await page.goto('/registro');
    await page.fill('#fullName', 'Carlos999 Mendez!');
    await expect(page.locator('#fullName')).toHaveValue('Carlos Mendez');
    await page.fill('#documentId', 'abc1723456789xyz');
    await expect(page.locator('#documentId')).toHaveValue('1723456789');
    await page.fill('#phone', 'tel0998877665!');
    await expect(page.locator('#phone')).toHaveValue('0998877665');
  });

  test('2. Control de permisos: Lector accede al catálogo digital pero NO a funciones administrativas', async ({
    page,
  }) => {
    await loginAs(page, 'ana.paredes@demo.bibliotech.local', 'Lector1234!');
    await expect(page).toHaveURL(/\/catalogo/);
    await expect(page.getByRole('heading', { name: /Catálogo Digital BiblioTech/i })).toBeVisible();

    // Intento de entrar al dashboard administrativo -> redirigido a /catalogo
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/catalogo/);

    // Intento de consumir endpoint administrativo -> 403 Forbidden
    const forbiddenStatus = await page.evaluate(async () => {
      const res = await fetch('/api/readers');
      return res.status;
    });
    expect(forbiddenStatus).toBe(403);

    // Accede a su cuenta personal
    await page.goto('/mi-cuenta');
    await expect(page.getByRole('heading', { name: /Mi Cuenta de Lector/i })).toBeVisible();
  });

  test('3. Flujo completo de Administrador: Dashboard, Libros + Persistencia tras logout/login, Lectores, Préstamo, Devolución, Reservas y Reportes', async ({
    page,
    browserName,
  }, testInfo) => {
    const suffix = `${browserName}-${testInfo.project.name.slice(0, 3)}-${Date.now().toString().slice(-4)}`;
    const uniqueIsbn = `978-${Math.floor(1000000000 + Math.random() * 8999999999)}`;
    const uniqueTitle = `Arquitectura BiblioTech ${suffix}`;
    const uniqueDoc = `1788${Date.now().toString().slice(-6)}`;
    const uniqueEmail = `lector.${suffix}@e2e.bibliotech.local`.toLowerCase();

    // Login como Administrador
    await loginAs(page, 'admin@bibliotech.edu', 'Admin1234!');
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('heading', { name: /Dashboard Bibliotecario/i })).toBeVisible();

    // Registrar libro nuevo
    await page.goto('/libros');
    await expect(page.getByRole('heading', { name: /Catálogo de Libros/i })).toBeVisible();
    await page.getByRole('button', { name: /Registrar libro/i }).click();
    await page.fill('#book-isbn', uniqueIsbn);
    await page.fill('#book-title', uniqueTitle);
    await page.fill('#book-publisher', 'Editorial QA');
    await page.fill('#book-year', '2026');
    await page.fill('#book-description', 'Libro creado en prueba End-to-End para verificar persistencia real.');
    await page.getByRole('button', { name: /Guardar libro/i }).click();
    await expect(page.getByText(uniqueTitle)).toBeVisible({ timeout: 10000 });

    // Cerrar sesión y volver a iniciar para confirmar persistencia real
    await page.evaluate(async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
    });
    await loginAs(page, 'admin@bibliotech.edu', 'Admin1234!');
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto(`/libros?search=${encodeURIComponent(uniqueTitle)}`);
    await expect(page.getByText(uniqueTitle)).toBeVisible();

    // Registrar nuevo lector y comprobar filtros en vivo (solo letras en nombre / solo números en documento)
    await page.goto('/lectores');
    await expect(page.getByRole('heading', { name: /Gestión de Lectores/i })).toBeVisible();
    await page.getByRole('button', { name: /Registrar lector/i }).click();
    const letterTag = testInfo.project.name.startsWith('mobile') ? 'Movil' : 'Escritorio';
    await page.fill('#rdr-name', `Lector Prueba ${letterTag} 12345`);
    await expect(page.locator('#rdr-name')).toHaveValue(`Lector Prueba ${letterTag} `);
    await page.fill('#rdr-doc', `abc${uniqueDoc}xyz`);
    await expect(page.locator('#rdr-doc')).toHaveValue(uniqueDoc);
    await page.fill('#rdr-phone', '099abc123456');
    await expect(page.locator('#rdr-phone')).toHaveValue('099123456');
    await page.fill('#rdr-email', uniqueEmail);
    await page.getByRole('button', { name: /^Guardar$/i }).click();
    await expect(page.getByText(uniqueEmail)).toBeVisible({ timeout: 10000 });

    // Registrar préstamo y luego devolución
    await page.goto('/prestamos');
    await expect(page.getByRole('heading', { name: /Préstamos, Devoluciones y Renovaciones/i })).toBeVisible();
    await page.getByRole('button', { name: /Registrar préstamo/i }).click();
    await page.getByRole('button', { name: /Confirmar préstamo/i }).click();
    await expect(page.getByText(/Préstamo PR-/i).first()).toBeVisible({ timeout: 10000 });

    // Devolver el primer préstamo activo visible
    await page.getByRole('button', { name: /Devolver/i }).first().click();
    await page.getByRole('button', { name: /Confirmar devolución/i }).click();
    await expect(page.getByText(/Devolución completada/i)).toBeVisible({ timeout: 10000 });

    // Reservas
    await page.goto('/reservas');
    await expect(page.getByRole('heading', { name: /Reservas y Cola de Espera/i })).toBeVisible();

    // Reportes
    await page.goto('/reportes');
    await expect(page.getByRole('heading', { name: /Centro de Reportes/i })).toBeVisible();
    await page.getByRole('tab', { name: /Préstamos/i }).click();
    await expect(page.getByText(/Préstamos —/i)).toBeVisible();
  });
});
