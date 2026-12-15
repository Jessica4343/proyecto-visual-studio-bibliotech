import { describe, expect, it } from 'vitest';
import {
  assertLoanEligibility,
  assertRenewalEligibility,
  assertReservationEligibility,
  calculateDaysOverdue,
  calculateDueDate,
  calculateFineAmountCents,
  centsToDecimal,
  DomainRuleError,
  sanitizeText,
  validateFinePayment,
} from '@/domain/rules';
import {
  authorSchema,
  bookSchema,
  categorySchema,
  copySchema,
  loginSchema,
  readerSchema,
  recordPaymentSchema,
  registerReaderSchema,
} from '@/validators/schemas';
import {
  filterAuthorName,
  filterDecimalOnly,
  filterDigitsOnly,
  filterIsbn,
  filterLettersOnly,
} from '@/lib/inputFilters';
import { checkRateLimit, resetRateLimitKey } from '@/lib/security/rateLimit';
import { assertSafePayload, assertSameOrigin } from '@/lib/security/guards';
import {
  assertAuthenticated,
  assertPermission,
  hasPermission,
  isAdminRole,
  isStaffRole,
} from '@/lib/rbac/permissions';
import type { SessionUser } from '@/types/models';

describe('Validaciones de formularios (Zod)', () => {
  it('valida credenciales de login correctamente y rechaza correos inválidos', () => {
    expect(loginSchema.safeParse({ email: 'admin@bibliotech.edu', password: 'Admin1234!' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: 'correo-invalido', password: '123' }).success).toBe(false);
  });

  it('valida registro de lector con contraseña robusta y coincidencia', () => {
    const valid = registerReaderSchema.safeParse({
      fullName: 'Lucía Fernández',
      documentId: '1729998881',
      email: 'lucia@correo.com',
      password: 'Password1',
      confirmPassword: 'Password1',
    });
    expect(valid.success).toBe(true);

    const mismatch = registerReaderSchema.safeParse({
      fullName: 'Lucía Fernández',
      documentId: '1729998881',
      email: 'lucia@correo.com',
      password: 'Password1',
      confirmPassword: 'OtraPassword1',
    });
    expect(mismatch.success).toBe(false);
  });

  it('valida libro con ISBN válido y al menos un autor', () => {
    expect(
      bookSchema.safeParse({
        isbn: '978-0132350884',
        title: 'Libro de Prueba',
        categoryId: 'cat-01',
        authorIds: ['aut-01'],
        publisher: 'Editorial X',
        publicationYear: 2024,
        language: 'Español',
        description: 'Descripción suficientemente extensa para pasar validación.',
      }).success
    ).toBe(true);

    expect(
      bookSchema.safeParse({
        isbn: 'INVALID-ISBN',
        title: 'X',
        categoryId: '',
        authorIds: [],
        publisher: '',
        publicationYear: 1200,
        description: 'Corta',
      }).success
    ).toBe(false);
  });

  it('valida ejemplares, lectores y pagos administrativos', () => {
    expect(
      copySchema.safeParse({
        bookId: 'bk-001',
        code: 'BT-99001',
        status: 'DISPONIBLE',
        location: 'Sala A - Estante 2',
        acquisitionDate: '2026-01-15',
      }).success
    ).toBe(true);

    expect(
      readerSchema.safeParse({
        documentId: '1755511122',
        fullName: 'Pedro Torres',
        email: 'pedro@correo.com',
        status: 'ACTIVO',
      }).success
    ).toBe(true);

    expect(recordPaymentSchema.safeParse({ amount: 0, paymentMethod: 'EFECTIVO' }).success).toBe(false);
    expect(recordPaymentSchema.safeParse({ amount: 4.5, paymentMethod: 'TRANSFERENCIA' }).success).toBe(true);
  });

  it('rechaza números en campos de solo letras y rechaza letras en campos de solo números', () => {
    // Solo letras: rechaza dígitos en nombres, categorías, nacionalidades, idioma y editorial
    expect(
      readerSchema.safeParse({
        documentId: '1755511122',
        fullName: 'Pedro123 Torres',
        email: 'pedro@correo.com',
        status: 'ACTIVO',
      }).success
    ).toBe(false);

    expect(categorySchema.safeParse({ name: 'Ciencia 2026' }).success).toBe(false);
    expect(authorSchema.safeParse({ fullName: 'Autor 99', nationality: 'Ecuador1' }).success).toBe(false);
    expect(
      bookSchema.safeParse({
        isbn: '978-0132350884',
        title: 'Libro Válido',
        categoryId: 'cat-01',
        authorIds: ['aut-01'],
        publisher: 'Editorial 123',
        publicationYear: 2025,
        language: 'Español2',
        description: 'Descripción suficientemente extensa para pasar validación.',
      }).success
    ).toBe(false);

    // Solo números: rechaza letras en documento, teléfono, año y páginas
    expect(
      readerSchema.safeParse({
        documentId: 'ABC123456',
        fullName: 'Pedro Torres',
        email: 'pedro@correo.com',
        phone: '099abc123',
        status: 'ACTIVO',
      }).success
    ).toBe(false);

    expect(authorSchema.safeParse({ fullName: 'María López', birthYear: '19ab' }).success).toBe(false);

    // Filtros de entrada en tiempo real
    expect(filterLettersOnly('Ana123 María!@#')).toBe('Ana María');
    expect(filterAuthorName('Robert C. Martin 42!')).toBe('Robert C. Martin ');
    expect(filterDigitsOnly('17ab20cd01')).toBe('172001');
    expect(filterIsbn('978-abc0132350884')).toBe('978-0132350884');
    expect(filterDecimalOnly('12abc.345.6')).toBe('12.34');
  });
});

describe('Reglas de vencimientos y cálculo exacto de multas', () => {
  it('calcula fecha de vencimiento correctamente', () => {
    const start = new Date('2026-05-01T12:00:00.000Z');
    const due = calculateDueDate(start, 14);
    expect(due.toISOString().slice(0, 10)).toBe('2026-05-15');
  });

  it('calcula 0 días de retraso si se devuelve a tiempo o antes', () => {
    const due = new Date('2026-05-15T12:00:00.000Z');
    expect(calculateDaysOverdue(due, new Date('2026-05-15T12:00:00.000Z'))).toBe(0);
    expect(calculateDaysOverdue(due, new Date('2026-05-14T10:00:00.000Z'))).toBe(0);
  });

  it('calcula días de retraso y multa exacta sin imprecisión de punto flotante', () => {
    const due = new Date('2026-05-10T12:00:00.000Z');
    const returned = new Date('2026-05-13T14:00:00.000Z');
    const days = calculateDaysOverdue(due, returned);
    expect(days).toBe(4);

    const fineCents = calculateFineAmountCents(days, 1.5);
    expect(fineCents).toBe(600);
    expect(centsToDecimal(fineCents)).toBe(6);

    // Caso clásico de error float (0.1 + 0.2) resuelto en centavos enteros
    const partial = validateFinePayment({
      fineStatus: 'PENDIENTE',
      fineAmount: 0.3,
      paidAmount: 0.1,
      paymentAmount: 0.2,
    });
    expect(partial.newPaidAmount).toBe(0.3);
    expect(partial.remainingBalance).toBe(0);
    expect(partial.newStatus).toBe('PAGADA');
  });

  it('rechaza pagos que superan el saldo o sobre multas ya pagadas', () => {
    expect(() =>
      validateFinePayment({
        fineStatus: 'PENDIENTE',
        fineAmount: 5,
        paidAmount: 2,
        paymentAmount: 4,
      })
    ).toThrow(DomainRuleError);

    expect(() =>
      validateFinePayment({
        fineStatus: 'PAGADA',
        fineAmount: 5,
        paidAmount: 5,
        paymentAmount: 1,
      })
    ).toThrow(DomainRuleError);
  });
});

describe('Reglas de préstamos, renovaciones, reservas y sanitización', () => {
  it('bloquea préstamo si lector suspendido, ejemplar no disponible o límite superado', () => {
    expect(() =>
      assertLoanEligibility({ readerStatus: 'SUSPENDIDO', copyStatus: 'DISPONIBLE', activeLoansCount: 0, maxActiveLoans: 3 })
    ).toThrow(/suspendido/i);

    expect(() =>
      assertLoanEligibility({ readerStatus: 'ACTIVO', copyStatus: 'PRESTADO', activeLoansCount: 0, maxActiveLoans: 3 })
    ).toThrow(/no está disponible/i);

    expect(() =>
      assertLoanEligibility({ readerStatus: 'ACTIVO', copyStatus: 'DISPONIBLE', activeLoansCount: 3, maxActiveLoans: 3 })
    ).toThrow(/límite máximo/i);
  });

  it('bloquea renovación si préstamo vencido, límite alcanzado o existen reservas en cola', () => {
    const future = new Date(Date.now() + 86400000 * 3);
    const past = new Date(Date.now() - 86400000);
    const now = new Date();

    expect(() =>
      assertRenewalEligibility({
        loanStatus: 'ACTIVO',
        dueDate: past,
        now,
        renewalCount: 0,
        maxRenewals: 2,
        hasCompetingReservations: false,
      })
    ).toThrow(/vencido/i);

    expect(() =>
      assertRenewalEligibility({
        loanStatus: 'ACTIVO',
        dueDate: future,
        now,
        renewalCount: 2,
        maxRenewals: 2,
        hasCompetingReservations: false,
      })
    ).toThrow(/límite máximo/i);

    expect(() =>
      assertRenewalEligibility({
        loanStatus: 'ACTIVO',
        dueDate: future,
        now,
        renewalCount: 0,
        maxRenewals: 2,
        hasCompetingReservations: true,
      })
    ).toThrow(/reservas pendientes/i);
  });

  it('bloquea reservas duplicadas o de lectores suspendidos', () => {
    expect(() =>
      assertReservationEligibility({
        readerStatus: 'SUSPENDIDO',
        hasActiveReservationForBook: false,
        hasActiveLoanForBook: false,
      })
    ).toThrow(/suspendido/i);

    expect(() =>
      assertReservationEligibility({
        readerStatus: 'ACTIVO',
        hasActiveReservationForBook: true,
        hasActiveLoanForBook: false,
      })
    ).toThrow(/reserva activa/i);
  });

  it('sanitiza etiquetas HTML peligrosas', () => {
    expect(sanitizeText('<script>alert(1)</script>Hola Mundo')).toBe('alert(1)Hola Mundo');
  });
});

describe('Control de acceso por roles (RBAC)', () => {
  const admin: SessionUser = {
    id: '1', email: 'a@b.c', fullName: 'Admin', role: 'ADMINISTRADOR', readerId: null, phone: null, isActive: true,
  };
  const librarian: SessionUser = {
    id: '2', email: 'b@b.c', fullName: 'Biblio', role: 'BIBLIOTECARIO', readerId: null, phone: null, isActive: true,
  };
  const reader: SessionUser = {
    id: '3', email: 'c@b.c', fullName: 'Lector', role: 'LECTOR', readerId: 'r1', phone: null, isActive: true,
  };

  it('asigna permisos estrictos por rol', () => {
    expect(isAdminRole(admin.role)).toBe(true);
    expect(isStaffRole(librarian.role)).toBe(true);
    expect(isStaffRole(reader.role)).toBe(false);

    expect(hasPermission('ADMINISTRADOR', 'settings:manage')).toBe(true);
    expect(hasPermission('BIBLIOTECARIO', 'settings:manage')).toBe(false);
    expect(hasPermission('BIBLIOTECARIO', 'fines:collect')).toBe(true);
    expect(hasPermission('LECTOR', 'catalog:write')).toBe(false);
    expect(hasPermission('LECTOR', 'reservations:self')).toBe(true);
  });

  it('lanza 401 sin sesión y 403 cuando un lector intenta funciones administrativas', () => {
    expect(() => assertAuthenticated(null)).toThrow(DomainRuleError);
    expect(() => assertPermission(reader, 'catalog:write')).toThrow(DomainRuleError);
    expect(() => assertPermission(reader, 'fines:collect')).toThrow(DomainRuleError);
    expect(() => assertPermission(librarian, 'audit:view')).toThrow(DomainRuleError);
    expect(() => assertPermission(admin, 'audit:view')).not.toThrow();
  });
});

describe('Defensa contra ataques (Rate Limit, CSRF, XSS, Prototype Pollution)', () => {
  it('limita intentos excesivos de fuerza bruta con rate-limiter', () => {
    const key = 'test-bruteforce-key';
    resetRateLimitKey(key);
    expect(checkRateLimit(key, 3, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 3, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 3, 60_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 3, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    resetRateLimitKey(key);
  });

  it('bloquea payloads maliciosos XSS y Prototype Pollution', () => {
    expect(() => assertSafePayload({ title: '<script>alert("xss")</script>' })).toThrow(/peligroso/i);
    expect(() => assertSafePayload({ url: 'javascript:alert(1)' })).toThrow(/peligroso/i);
    expect(() => assertSafePayload(JSON.parse('{"__proto__":{"isAdmin":true}}'))).toThrow(/reservada/i);
    expect(() => assertSafePayload({ name: 'Sofía Mendoza', doc: '1723456789' })).not.toThrow();
  });

  it('bloquea solicitudes mutadoras con origen distinto (CSRF)', () => {
    const evilReq = new Request('https://bibliotech.local/api/books', {
      method: 'POST',
      headers: {
        host: 'bibliotech.local',
        origin: 'https://atacante.evil',
      },
    });
    expect(() => assertSameOrigin(evilReq)).toThrow(/CSRF/i);

    const legitReq = new Request('https://bibliotech.local/api/books', {
      method: 'POST',
      headers: {
        host: 'bibliotech.local',
        origin: 'https://bibliotech.local',
      },
    });
    expect(() => assertSameOrigin(legitReq)).not.toThrow();
  });
});
