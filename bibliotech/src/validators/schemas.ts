import { z } from 'zod';

const isbnRegex = /^(?=(?:\D*\d){10}(?:(?:\D*\d){3})?$)[\d-]+$/;
const documentIdRegex = /^[A-Za-z0-9-]{5,32}$/;

export const loginSchema = z.object({
  email: z.string().trim().email('Ingrese un correo electrónico válido.').toLowerCase(),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres.'),
});

export const registerReaderSchema = z
  .object({
    fullName: z.string().trim().min(3, 'Ingrese el nombre completo (mínimo 3 caracteres).').max(160),
    documentId: z
      .string()
      .trim()
      .regex(documentIdRegex, 'El documento debe tener entre 5 y 32 caracteres alfanuméricos.'),
    email: z.string().trim().email('Ingrese un correo electrónico válido.').toLowerCase(),
    phone: z.string().trim().max(30).optional().or(z.literal('')),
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
  name: z.string().trim().min(2, 'El nombre de la categoría es obligatorio.').max(100),
  description: z.string().trim().max(400).optional().or(z.literal('')),
});

export const authorSchema = z.object({
  fullName: z.string().trim().min(2, 'El nombre del autor es obligatorio.').max(160),
  nationality: z.string().trim().max(80).optional().or(z.literal('')),
  birthYear: z
    .union([z.coerce.number().int().min(-1000).max(2100), z.literal(''), z.null()])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v)),
  biography: z.string().trim().max(2000).optional().or(z.literal('')),
});

export const bookSchema = z.object({
  isbn: z
    .string()
    .trim()
    .regex(isbnRegex, 'Ingrese un ISBN-10 o ISBN-13 válido (solo dígitos y guiones).'),
  title: z.string().trim().min(2, 'El título es obligatorio.').max(240),
  subtitle: z.string().trim().max(240).optional().or(z.literal('')),
  categoryId: z.string().min(1, 'Seleccione una categoría.'),
  authorIds: z.array(z.string().min(1)).min(1, 'Seleccione al menos un autor.'),
  publisher: z.string().trim().min(2, 'La editorial es obligatoria.').max(140),
  publicationYear: z.coerce
    .number()
    .int('El año debe ser entero.')
    .min(1450, 'Año mínimo: 1450.')
    .max(2100, 'Año máximo: 2100.'),
  language: z.string().trim().min(2).max(40).default('Español'),
  pages: z
    .union([z.coerce.number().int().positive('Debe ser mayor a 0.'), z.literal(''), z.null()])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v)),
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
    .regex(documentIdRegex, 'Documento inválido (5 a 32 caracteres alfanuméricos).'),
  fullName: z.string().trim().min(3, 'El nombre completo es obligatorio.').max(160),
  email: z.string().trim().email('Correo electrónico inválido.').toLowerCase(),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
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
  amount: z.coerce.number().positive('El monto debe ser mayor a cero.'),
  paymentMethod: z.enum(['EFECTIVO', 'TRANSFERENCIA', 'TARJETA_POS', 'OTRO']),
  referenceNote: z.string().trim().max(160).optional().or(z.literal('')),
});

export const updateSettingsSchema = z.object({
  loanDurationDays: z.coerce.number().int().min(1).max(90),
  maxActiveLoansPerReader: z.coerce.number().int().min(1).max(20),
  maxRenewalsPerLoan: z.coerce.number().int().min(0).max(10),
  renewalExtensionDays: z.coerce.number().int().min(1).max(60),
  dailyFineRate: z.coerce.number().min(0).max(100),
  reservationHoldDays: z.coerce.number().int().min(1).max(15),
  libraryName: z.string().trim().min(3).max(120),
});
