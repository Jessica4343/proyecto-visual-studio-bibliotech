/**
 * BIBLIOGEST - BATERÍA DE PRUEBAS DE VALIDACIÓN, REGLAS DE NEGOCIO, ESQUEMA SQL Y CONECTIVIDAD
 */

import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import {
  bookSchema,
  changePasswordSchema,
  fineManualSchema,
  finePaymentSchema,
  librarySettingsSchema,
  readerSchema,
} from '../src/schemas/bibliogestSchemas';
import { authService } from '../src/services/authService';
import { isSupabaseConfigured, supabase } from '../src/lib/supabase';
import {
  addDaysISO,
  calculateOverdueDays,
  formatDateDDMMAAAA,
  formatUSD,
} from '../src/utils/formatters';
import {
  validateEcuadorianCedula,
  validateIdentification,
  validateIsbn,
} from '../src/utils/validators';

dotenv.config();

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string, detail?: unknown) {
  if (condition) {
    console.log(`  PASS: ${label}`);
    passed++;
  } else {
    console.error(`  FAIL: ${label}`, detail ?? '');
    failed++;
  }
}

async function runTests() {
  console.log('\n==============================================================');
  console.log('BIBLIOGEST - EJECUCION DE PRUEBAS DEL SISTEMA');
  console.log('==============================================================\n');

  // 1. Validadores Ecuador e ISBN
  console.log('1. Validaciones de Cédula Ecuatoriana e ISBN');
  assert(validateEcuadorianCedula('1710034065').isValid, 'Cédula válida 1710034065 aceptada');
  assert(!validateEcuadorianCedula('1710034060').isValid, 'Cédula con dígito verificador incorrecto rechazada');
  assert(!validateEcuadorianCedula('9910034065').isValid, 'Cédula con provincia inválida rechazada');
  assert(validateIdentification('AB123456').isValid, 'Pasaporte alfanumérico válido aceptado');

  assert(validateIsbn('978-0-13-235088-4').isValid, 'ISBN-13 válido (Clean Code) aceptado');
  assert(!validateIsbn('978-0-13-235088-9').isValid, 'ISBN-13 con dígito de control erróneo rechazado');
  assert(validateIsbn('0-13-235088-2').isValid, 'ISBN-10 válido aceptado');

  // 2. Formateadores Ecuador (USD, DD/MM/AAAA, retraso)
  console.log('\n2. Formateadores USD, DD/MM/AAAA y cálculo de retrasos');
  assert(formatUSD(12.5) === '$12.50', 'Formato USD correcto ($12.50)');
  assert(formatDateDDMMAAAA('2026-12-01') === '01/12/2026', 'Formato fecha DD/MM/AAAA correcto');
  assert(addDaysISO('2026-12-01', 7) === '2026-12-08', 'Suma de días de préstamo correcta');
  assert(calculateOverdueDays('2026-11-25', '2026-12-01') === 6, 'Cálculo exacto de días de retraso (6 días)');
  assert(calculateOverdueDays('2026-12-05', '2026-12-01') === 0, 'Sin retraso antes de fecha límite');

  // 3. Esquemas Zod
  console.log('\n3. Validación de esquemas Zod');
  const validReader = readerSchema.safeParse({
    identification: '1710034065',
    first_name: 'Mateo',
    last_name: 'Andrade',
    email: 'mateo@ejemplo.ec',
    phone: '+593 99 111 2222',
    address: 'Av. Amazonas, Quito',
    reader_type: 'estudiante',
    is_active: true,
  });
  assert(validReader.success, 'readerSchema valida datos ecuatorianos correctos');

  const invalidReader = readerSchema.safeParse({
    identification: '1710034069',
    first_name: 'M',
    last_name: 'A',
    email: 'no-es-correo',
    phone: '12',
    address: 'abc',
    reader_type: 'estudiante',
    is_active: true,
  });
  assert(!invalidReader.success, 'readerSchema rechaza identificación y correo inválidos');

  const validBook = bookSchema.safeParse({
    isbn: '9780132350884',
    title: 'Clean Code',
    category_id: '11111111-1111-4111-8111-111111111102',
    publisher_id: '22222222-2222-4222-8222-222222222204',
    author_ids: ['33333333-3333-4333-8333-333333333307'],
    language: 'Inglés',
    physical_location: 'Estante B-01',
    is_active: true,
  });
  assert(validBook.success, 'bookSchema valida ficha bibliográfica y múltiples autores');

  const invalidFine = fineManualSchema.safeParse({
    reader_id: '66666666-6666-4666-8666-666666666601',
    reason: 'dano',
    description: 'Daño',
    amount: -5,
  });
  assert(!invalidFine.success, 'fineManualSchema rechaza montos negativos');

  assert(
    finePaymentSchema.safeParse({ amount: 2.5, payment_method: 'efectivo_administrativo' }).success,
    'finePaymentSchema valida pago administrativo en efectivo'
  );
  assert(
    !changePasswordSchema.safeParse({ newPassword: 'abc', confirmPassword: 'xyz' }).success,
    'changePasswordSchema rechaza contraseñas débiles o distintas'
  );
  assert(
    librarySettingsSchema.safeParse({
      library_name: 'BiblioGest Central',
      address: 'Quito, Ecuador',
      phone: '022456789',
      email: 'info@bibliogest.ec',
      opening_hours: '08:00 - 18:00',
      max_loans_per_reader: 3,
      loan_duration_days: 7,
      daily_fine_usd: 0.5,
      reservation_pickup_days: 2,
      loan_policies: 'Política vigente de la biblioteca.',
      email_notifications_enabled: false,
    }).success,
    'librarySettingsSchema valida configuración completa'
  );

  // 4. Permisos RBAC
  console.log('\n4. Reglas de permisos RBAC');
  assert(authService.isAdmin('admin') && !authService.isAdmin('librarian'), 'Solo admin tiene privilegio de administrador');
  assert(authService.isStaff('librarian') && !authService.isStaff('reader'), 'Bibliotecario es personal y Lector no');
  assert(authService.getDefaultRouteForRole('reader') === '/catalogo', 'Lector redirige a /catalogo');
  assert(authService.getDefaultRouteForRole('admin') === '/dashboard', 'Administrador redirige a /dashboard');

  // 5. Verificación estructural de migraciones SQL y seed.sql
  console.log('\n5. Verificación estructural de migraciones SQL y seed.sql');
  const schemaSql = fs.readFileSync(
    path.resolve('supabase/migrations/20261201000100_bibliogest_schema.sql'),
    'utf-8'
  );
  const rlsSql = fs.readFileSync(
    path.resolve('supabase/migrations/20261201000200_bibliogest_rls_and_rpcs.sql'),
    'utf-8'
  );
  const seedSql = fs.readFileSync(path.resolve('supabase/seed.sql'), 'utf-8');

  const requiredTables = [
    'profiles',
    'roles',
    'library_settings',
    'readers',
    'books',
    'authors',
    'book_authors',
    'categories',
    'publishers',
    'book_copies',
    'loans',
    'loan_items',
    'returns',
    'reservations',
    'fines',
    'fine_payments',
    'notifications',
    'inventory_movements',
    'audit_logs',
  ];

  for (const tbl of requiredTables) {
    assert(schemaSql.includes(`CREATE TABLE ${tbl}`), `Tabla ${tbl} definida en migración`);
    assert(
      rlsSql.includes(`ALTER TABLE ${tbl} ENABLE ROW LEVEL SECURITY`),
      `RLS habilitado en tabla ${tbl}`
    );
  }

  assert((seedSql.match(/44444444-4444-4444-8444-4444444444\d\d/g) || []).length >= 20, 'seed.sql incluye al menos 20 libros');
  assert((seedSql.match(/33333333-3333-4333-8333-3333333333\d\d/g) || []).length >= 10, 'seed.sql incluye al menos 10 autores');
  assert((seedSql.match(/66666666-6666-4666-8666-6666666666\d\d/g) || []).length >= 10, 'seed.sql incluye al menos 10 lectores');

  // 6. Prueba de conexión en vivo contra Supabase (si está configurado)
  console.log('\n6. Verificación de conexión real con Supabase');
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.from('library_settings').select('id, library_name').eq('id', 1).maybeSingle();
    assert(!error && Boolean(data), 'Conexión real a PostgreSQL/Supabase verificada', error);
  } else {
    console.log('  INFO: VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY aún no configurados en .env; pruebas en vivo omitidas.');
  }

  console.log('\n==============================================================');
  console.log(`RESULTADO: ${passed} pruebas exitosas | ${failed} fallidas`);
  console.log('==============================================================\n');

  if (failed > 0) process.exit(1);
}

runTests();
