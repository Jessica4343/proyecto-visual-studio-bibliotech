import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { LocalRepository } from '@/repositories/local/localRepository';
import { assertAuthenticated, assertPermission } from '@/lib/rbac/permissions';
import type { SessionUser } from '@/types/models';

const TEST_DB_PATH = path.join(process.cwd(), 'data', 'bibliotech.integration.test.db.json');

describe('Pruebas de Integración y Escenarios Negativos (Persistencia Real)', () => {
  let repo: LocalRepository;
  let admin: SessionUser;
  let librarian: SessionUser;
  let readerUser: SessionUser;

  beforeEach(async () => {
    process.env.BIBLIOTECH_DATA_FILE = TEST_DB_PATH;
    process.env.BIBLIOTECH_SEED_DEMO_DATA = 'true';
    if (fs.existsSync(TEST_DB_PATH)) {
      fs.unlinkSync(TEST_DB_PATH);
    }
    repo = new LocalRepository();
    const authAdmin = await repo.authenticateLocal('admin@bibliotech.edu', 'Admin1234!');
    const authBiblio = await repo.authenticateLocal('bibliotecario@bibliotech.edu', 'Biblio1234!');
    const authReader = await repo.authenticateLocal('ana.paredes@demo.bibliotech.local', 'Lector1234!');
    expect(authAdmin).not.toBeNull();
    expect(authBiblio).not.toBeNull();
    expect(authReader).not.toBeNull();
    admin = authAdmin!;
    librarian = authBiblio!;
    readerUser = authReader!;
  });

  afterAll(() => {
    if (fs.existsSync(TEST_DB_PATH)) {
      fs.unlinkSync(TEST_DB_PATH);
    }
  });

  it('verifica semillas iniciales reproducibles (50 libros, 15 autores, 10 categorías, 75 ejemplares, 20 lectores)', async () => {
    const [categories, authors, books, copies, readers] = await Promise.all([
      repo.listCategories(),
      repo.listAuthors(),
      repo.listBooks({ page: 1, pageSize: 100 }),
      repo.listCopies(),
      repo.listReaders(),
    ]);

    expect(categories.length).toBe(10);
    expect(authors.length).toBe(15);
    expect(books.total).toBe(50);
    expect(copies.length).toBe(75);
    expect(readers.length).toBe(20);
  });

  it('registra lector nuevo, autentica y persiste entre instancias del repositorio', async () => {
    const reg = await repo.registerReaderAccount({
      fullName: 'Camila Integración',
      documentId: '1799001122',
      email: 'camila.integracion@test.edu',
      password: 'SecurePass9',
    });
    expect(reg.user.role).toBe('LECTOR');

    // Nueva instancia leyendo del mismo archivo persistido en disco
    const freshRepo = new LocalRepository();
    const loggedIn = await freshRepo.authenticateLocal('camila.integracion@test.edu', 'SecurePass9');
    expect(loggedIn?.email).toBe('camila.integracion@test.edu');
    expect(await freshRepo.authenticateLocal('camila.integracion@test.edu', 'WrongPass')).toBeNull();
  });

  it('ejecuta CRUD de categoría, autor, libro y ejemplar con integridad referencial', async () => {
    const cat = await repo.createCategory({ name: 'Astronomía Aplicada', description: 'Observación espacial' }, admin);
    const aut = await repo.createAuthor({ fullName: 'Vera Rubin', nationality: 'Estadounidense', birthYear: 1928 }, admin);
    const book = await repo.createBook(
      {
        isbn: '978-9999000012',
        title: 'Materia Oscura y Galaxias',
        categoryId: cat.id,
        authorIds: [aut.id, 'aut-06'],
        publisher: 'Observatorio Press',
        publicationYear: 2025,
        language: 'Español',
        pages: 310,
        description: 'Estudio observacional de curvas de rotación galáctica.',
      },
      admin
    );
    expect(book.authorNames?.length).toBe(2);

    // No debe permitir eliminar categoría con libros dependientes
    await expect(repo.deleteCategory(cat.id, admin)).rejects.toThrow(/asociados/i);

    const copy = await repo.createCopy(
      {
        bookId: book.id,
        code: 'BT-TEST-001',
        status: 'DISPONIBLE',
        location: 'Sala Z - Estante 1',
        acquisitionDate: '2026-06-01',
      },
      admin
    );
    expect(copy.code).toBe('BT-TEST-001');
  });

  it('ejecuta ciclo completo: préstamo -> renovación -> devolución con multa -> pago administrativo', async () => {
    // 1. Crear préstamo de ejemplar disponible
    const loan = await repo.createLoan(
      { readerId: 'rdr-003', copyId: 'cp-020', conditionOnLoan: 'Excelente', notes: 'Préstamo de prueba' },
      librarian
    );
    expect(loan.status).toBe('ACTIVO');

    // 2. Verificar que el ejemplar cambió a PRESTADO
    const copies = await repo.listCopies({ search: 'BT-00020' });
    expect(copies[0]?.status).toBe('PRESTADO');

    // 3. Renovar préstamo activo sin reservas pendientes
    const renewed = await repo.renewLoan(loan.id, 'Extensión de investigación', librarian);
    expect(renewed.renewalCount).toBe(1);

    // 4. Devolver préstamo vencido demo (ln-002) para verificar multa automática + cola de reservas
    const ret = await repo.returnLoan('ln-002', { conditionOnReturn: 'Bueno' }, librarian);
    expect(ret.daysOverdue).toBeGreaterThan(0);
    expect(ret.fine).not.toBeNull();
    // ln-002 era bk-006 que tenía a res-001 (rdr-005) en cola de espera!
    expect(ret.assignedReservation?.status).toBe('DISPONIBLE_RETIRO');

    // 5. Confirmar pago administrativo de la multa generada
    const fine = ret.fine!;
    const payResult = await repo.recordFinePayment(
      fine.id,
      { amount: fine.amount, paymentMethod: 'EFECTIVO', referenceNote: 'Ventanilla 1' },
      librarian
    );
    expect(payResult.fine.status).toBe('PAGADA');
    expect(payResult.fine.balance).toBe(0);
    expect(payResult.payment.receiptNumber).toMatch(/^COMP-/);
  });

  describe('Pruebas Negativas Obligatorias', () => {
    it('1. rechaza ISBN duplicado', async () => {
      await expect(
        repo.createBook(
          {
            isbn: '978-0307474728', // Ya pertenece a Cien años de soledad
            title: 'Otro Libro',
            categoryId: 'cat-01',
            authorIds: ['aut-01'],
            publisher: 'Test',
            publicationYear: 2025,
            language: 'Español',
            description: 'Libro con ISBN repetido que debe ser rechazado.',
          },
          admin
        )
      ).rejects.toThrow(/ISBN/i);
    });

    it('2. rechaza correo duplicado y documento duplicado', async () => {
      await expect(
        repo.createReader(
          {
            documentId: '1799999999',
            fullName: 'Duplicado Email',
            email: 'ana.paredes@demo.bibliotech.local',
            status: 'ACTIVO',
          },
          librarian
        )
      ).rejects.toThrow(/correo/i);

      await expect(
        repo.createReader(
          {
            documentId: '1720000001',
            fullName: 'Duplicado Doc',
            email: 'unico@test.edu',
            status: 'ACTIVO',
          },
          librarian
        )
      ).rejects.toThrow(/documento/i);
    });

    it('3. rechaza préstamo de ejemplar no disponible (PRESTADO o MANTENIMIENTO)', async () => {
      await expect(
        repo.createLoan({ readerId: 'rdr-003', copyId: 'cp-001', conditionOnLoan: 'Bueno' }, librarian)
      ).rejects.toThrow(/no está disponible/i);

      await expect(
        repo.createLoan({ readerId: 'rdr-003', copyId: 'cp-061', conditionOnLoan: 'Bueno' }, librarian)
      ).rejects.toThrow(/no está disponible/i);
    });

    it('4. rechaza préstamo a lector suspendido', async () => {
      await expect(
        repo.createLoan({ readerId: 'rdr-019', copyId: 'cp-025', conditionOnLoan: 'Bueno' }, librarian)
      ).rejects.toThrow(/suspendido/i);
    });

    it('5. rechaza devolución duplicada', async () => {
      await expect(
        repo.returnLoan('ln-005', { conditionOnReturn: 'Bueno' }, librarian)
      ).rejects.toThrow(/ya fue devuelto/i);
    });

    it('6. rechaza renovación no permitida (préstamo vencido o reserva pendiente incompatible)', async () => {
      // ln-002 está atrasado
      await expect(repo.renewLoan('ln-002', 'Quiero renovar', librarian)).rejects.toThrow(/vencido|activos/i);

      // Crear reserva sobre bk-001 (que tiene préstamo activo ln-001 para rdr-001) por otro lector (rdr-008)
      await repo.createReservation({ readerId: 'rdr-008', bookId: 'bk-001' }, librarian);
      await expect(repo.renewLoan('ln-001', 'Quiero renovar', librarian)).rejects.toThrow(/reservas pendientes/i);
    });

    it('7. rechaza reserva duplicada del mismo lector para el mismo libro', async () => {
      await expect(
        repo.createReservation({ readerId: 'rdr-005', bookId: 'bk-006' }, librarian)
      ).rejects.toThrow(/reserva activa/i);
    });

    it('8 y 9. bloquea acceso de lector a funciones administrativas y acceso sin autenticación', () => {
      expect(() => assertPermission(readerUser, 'catalog:write')).toThrow(/permisos suficientes/i);
      expect(() => assertPermission(readerUser, 'loans:manage')).toThrow(/permisos suficientes/i);
      expect(() => assertPermission(readerUser, 'fines:collect')).toThrow(/permisos suficientes/i);
      expect(() => assertAuthenticated(null)).toThrow(/iniciar sesión/i);
    });
  });
});
