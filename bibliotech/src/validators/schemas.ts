import { z } from 'zod';

const isbnRegex = /^(?=(?:\D*\d){10}(?:(?:\D*\d){3})?$)[\d-]+$/;
const digitsOnlyDocRegex = /^\d{5,20}$/;
const digitsOnlyPhoneRegex = /^\d{7,15}$/;
const lettersOnlyRegex = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]+$/;
const authorNameRegex = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü.\s'-]+$/;
const lettersHyphenRegex = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s-]+$/;
const publisherRegex = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s&.'-]+$/;

export const loginSchema = z.object({
  email: z.string().trim().email('Ingrese un correo electrónico válido.').toLowerCase(),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres.'),
});

export const registerReaderSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(3, 'Ingrese el nombre completo (mínimo 3 caracteres).')
      .max(160)
      .regex(lettersOnlyRegex, 'El nombre completo solo puede contener letras y espacios.'),
    documentId: z
      .string()
      .trim()
      .regex(digitsOnlyDocRegex, 'El documento de identidad solo permite números (5 a 20 dígitos).'),
    email: z.string().trim().email('Ingrese un correo electrónico válido.').toLowerCase(),
    phone: z
      .string()
      .trim()
      .regex(digitsOnlyPhoneRegex, 'El teléfono solo permite números (7 a 15 dígitos).')
      .optional()
      .or(z.literal('')),
    address: z.string().trim().max(240).optional().or(z.literal('')),
    password: z
      .string()
      .min(8, 'La contraseña debe tener al menos 8 caracteres.')
      .regex(/[A-Z]/, 'Debe incluir al menos una letra mayúscula.')
      .regex(/[0-9]/, 'Debe incluir al menos un número.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Las contraseñas no coinciden.',
    path: ['confirmPassword'],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Ingrese un correo electrónico válido.').toLowerCase(),
});

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'El nombre de la categoría es obligatorio.')
    .max(100)
    .regex(lettersOnlyRegex, 'El nombre de la categoría solo puede contener letras y espacios.'),
  description: z.string().trim().max(400).optional().or(z.literal('')),
});

export const authorSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'El nombre del autor es obligatorio.')
    .max(160)
    .regex(authorNameRegex, 'El nombre del autor solo puede contener letras (sin números).'),
  nationality: z
    .string()
    .trim()
    .max(80)
    .regex(lettersHyphenRegex, 'La nacionalidad solo puede contener letras (sin números).')
    .optional()
    .or(z.literal('')),
  birthYear: z
    .union([
      z.string().trim().regex(/^\d{1,4}$/, 'El año de nacimiento solo permite números.').transform(Number),
      z.number().int(),
      z.literal(''),
      z.null(),
    ])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 2100), {
      message: 'Ingrese un año numérico válido (1 a 2100).',
    }),
  biography: z.string().trim().max(2000).optional().or(z.literal('')),
});

export const bookSchema = z.object({
  isbn: z
    .string()
    .trim()
    .regex(isbnRegex, 'Ingrese un ISBN-10 o ISBN-13 válido (solo números y guiones).'),
  title: z.string().trim().min(2, 'El título es obligatorio.').max(240),
  subtitle: z.string().trim().max(240).optional().or(z.literal('')),
  categoryId: z.string().min(1, 'Seleccione una categoría.'),
  authorIds: z.array(z.string().min(1)).min(1, 'Seleccione al menos un autor.'),
  publisher: z
    .string()
    .trim()
    .min(2, 'La editorial es obligatoria.')
    .max(140)
    .regex(publisherRegex, 'La editorial solo puede contener letras (sin números).'),
  publicationYear: z.coerce
    .number({ invalid_type_error: 'El año de publicación solo permite números.' })
    .int('El año debe ser un número entero.')
    .min(1450, 'Año mínimo: 1450.')
    .max(2100, 'Año máximo: 2100.'),
  language: z
    .string()
    .trim()
    .min(2, 'El idioma es obligatorio.')
    .max(40)
    .regex(lettersOnlyRegex, 'El idioma solo puede contener letras.')
    .default('Español'),
  pages: z
    .union([
      z.string().trim().regex(/^\d+$/, 'Las páginas solo permiten números enteros.').transform(Number),
      z.number().int().positive('Debe ser mayor a 0.'),
      z.literal(''),
      z.null(),
    ])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v))
    .refine((v) => v === null || (Number.isInteger(v) && v > 0), {
      message: 'Las páginas deben ser un número entero mayor a 0.',
    }),
  edition: z.string().trim().max(40).optional().or(z.literal('')),
  description: z.string().trim().min(10, 'La descripción debe tener al menos 10 caracteres.').max(3000),
  coverUrl: z.string().trim().optional().or(z.literal('')).nullable(),
});

export const copySchema = z.object({
  bookId: z.string().min(1, 'Seleccione un libro.'),
  code: z
    .string()
    .trim()
    .min(3, 'El código único del ejemplar debe tener al menos 3 caracteres.')
    .max(40)
    .regex(/^[A-Za-z0-9-_]+$/, 'Use solo letras, números, guiones o guión bajo.'),
  status: z.enum(['DISPONIBLE', 'PRESTADO', 'RESERVADO', 'MANTENIMIENTO', 'PERDIDO']).default('DISPONIBLE'),
  location: z.string().trim().min(2, 'Indique la ubicación física del ejemplar.').max(120),
  acquisitionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use el formato de fecha AAAA-MM-DD.'),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

export const readerSchema = z.object({
  documentId: z
    .string()
    .trim()
    .regex(digitsOnlyDocRegex, 'El documento de identidad solo permite números (5 a 20 dígitos).'),
  fullName: z
    .string()
    .trim()
    .min(3, 'El nombre completo es obligatorio.')
    .max(160)
    .regex(lettersOnlyRegex, 'El nombre completo solo puede contener letras y espacios.'),
  email: z.string().trim().email('Correo electrónico inválido.').toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(digitsOnlyPhoneRegex, 'El teléfono solo permite números (7 a 15 dígitos).')
    .optional()
    .or(z.literal('')),
  address: z.string().trim().max(240).optional().or(z.literal('')),
  status: z.enum(['ACTIVO', 'SUSPENDIDO']).default('ACTIVO'),
  suspensionReason: z.string().trim().max(300).optional().or(z.literal('')),
});

export const createLoanSchema = z.object({
  readerId: z.string().min(1, 'Seleccione un lector.'),
  copyId: z.string().min(1, 'Seleccione un ejemplar disponible.'),
  conditionOnLoan: z.string().trim().min(2).max(60).default('Bueno'),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

export const returnLoanSchema = z.object({
  conditionOnReturn: z.string().trim().min(2).max(60).default('Bueno'),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

export const renewLoanSchema = z.object({
  reason: z.string().trim().min(3, 'Indique el motivo de la renovación.').max(300).default('Renovación solicitada por lector'),
});

export const createReservationSchema = z.object({
  bookId: z.string().min(1, 'Seleccione un libro.'),
  readerId: z.string().optional(),
  notes: z.string().trim().max(400).optional().or(z.literal('')),
});

export const recordPaymentSchema = z.object({
  amount: z.coerce
    .number({ invalid_type_error: 'El monto solo permite valores numéricos.' })
    .positive('El monto debe ser mayor a cero.'),
  paymentMethod: z.enum(['EFECTIVO', 'TRANSFERENCIA', 'TARJETA_POS', 'OTRO']),
  referenceNote: z.string().trim().max(160).optional().or(z.literal('')),
});

export const updateSettingsSchema = z.object({
  loanDurationDays: z.coerce.number({ invalid_type_error: 'Solo números.' }).int('Solo números enteros.').min(1).max(90),
  maxActiveLoansPerReader: z.coerce.number({ invalid_type_error: 'Solo números.' }).int('Solo números enteros.').min(1).max(20),
  maxRenewalsPerLoan: z.coerce.number({ invalid_type_error: 'Solo números.' }).int('Solo números enteros.').min(0).max(10),
  renewalExtensionDays: z.coerce.number({ invalid_type_error: 'Solo números.' }).int('Solo números enteros.').min(1).max(60),
  dailyFineRate: z.coerce.number({ invalid_type_error: 'Solo números.' }).min(0).max(100),
  reservationHoldDays: z.coerce.number({ invalid_type_error: 'Solo números.' }).int('Solo números enteros.').min(1).max(15),
  libraryName: z
    .string()
    .trim()
    .min(3)
    .max(120)
    .regex(/^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s—–-]+$/, 'El nombre de la biblioteca solo puede contener letras y guiones (sin números).'),
});
