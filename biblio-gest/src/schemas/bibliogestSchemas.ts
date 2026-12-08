import { z } from 'zod';
import { validateIdentification, validateIsbn } from '../utils/validators';

export const loginSchema = z.object({
  email: z.string().trim().email('Ingresa un correo electrónico válido.'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres.'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Ingresa un correo electrónico válido.'),
});

export const changePasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'La nueva contraseña debe tener al menos 8 caracteres.')
      .regex(/[A-Z]/, 'Debe incluir al menos una letra mayúscula.')
      .regex(/[0-9]/, 'Debe incluir al menos un número.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Las contraseñas no coinciden.',
    path: ['confirmPassword'],
  });

export const categorySchema = z.object({
  name: z.string().trim().min(2, 'El nombre de la categoría es obligatorio.').max(120),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  is_active: z.boolean().default(true),
});

export const authorSchema = z.object({
  first_name: z.string().trim().min(2, 'Los nombres son obligatorios.').max(120),
  last_name: z.string().trim().min(2, 'Los apellidos son obligatorios.').max(120),
  nationality: z.string().trim().max(80).optional().or(z.literal('')),
  biography: z.string().trim().max(1500).optional().or(z.literal('')),
  is_active: z.boolean().default(true),
});

export const publisherSchema = z.object({
  name: z.string().trim().min(2, 'El nombre de la editorial es obligatorio.').max(150),
  country: z.string().trim().min(2, 'El país es obligatorio.').max(80),
  email: z
    .string()
    .trim()
    .email('Correo electrónico inválido.')
    .optional()
    .or(z.literal('')),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  address: z.string().trim().max(255).optional().or(z.literal('')),
  is_active: z.boolean().default(true),
});

export const bookSchema = z.object({
  isbn: z
    .string()
    .trim()
    .superRefine((val, ctx) => {
      const check = validateIsbn(val);
      if (!check.isValid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: check.message || 'ISBN inválido.',
        });
      }
    }),
  title: z.string().trim().min(2, 'El título es obligatorio.').max(220),
  subtitle: z.string().trim().max(220).optional().or(z.literal('')),
  description: z.string().trim().max(3000).optional().or(z.literal('')),
  category_id: z.string().uuid('Selecciona una categoría válida.'),
  publisher_id: z.string().uuid('Selecciona una editorial válida.'),
  author_ids: z.array(z.string().uuid()).min(1, 'Selecciona al menos un autor.'),
  publication_year: z.coerce
    .number()
    .int()
    .min(1450, 'Año inválido.')
    .max(2100, 'Año inválido.')
    .nullable()
    .optional(),
  pages: z.coerce
    .number()
    .int()
    .positive('El número de páginas debe ser mayor a 0.')
    .nullable()
    .optional(),
  language: z.string().trim().min(2, 'El idioma es obligatorio.').max(60),
  physical_location: z.string().trim().min(2, 'La ubicación física es obligatoria.').max(120),
  cover_url: z.string().trim().optional().or(z.literal('')),
  is_active: z.boolean().default(true),
  initial_copies_count: z.coerce.number().int().min(0).max(50).optional(),
});

export const readerSchema = z.object({
  identification: z
    .string()
    .trim()
    .superRefine((val, ctx) => {
      const res = validateIdentification(val);
      if (!res.isValid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: res.message || 'Identificación inválida.',
        });
      }
    }),
  first_name: z.string().trim().min(2, 'Los nombres son obligatorios.').max(100),
  last_name: z.string().trim().min(2, 'Los apellidos son obligatorios.').max(100),
  birth_date: z.string().optional().or(z.literal('')),
  email: z.string().trim().email('Ingresa un correo electrónico válido.'),
  phone: z.string().trim().min(7, 'El teléfono es obligatorio (mínimo 7 dígitos).').max(30),
  address: z.string().trim().min(5, 'La dirección es obligatoria.').max(255),
  reader_type: z.enum(['estudiante', 'docente', 'administrativo', 'publico_general']),
  is_active: z.boolean().default(true),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

export const bookCopySchema = z.object({
  book_id: z.string().uuid('Selecciona un libro válido.'),
  copy_code: z.string().trim().min(2, 'El código de ejemplar es obligatorio.').max(60),
  barcode: z.string().trim().max(80).optional().or(z.literal('')),
  physical_condition: z.enum(['nuevo', 'bueno', 'regular', 'deteriorado']),
  location: z.string().trim().min(2, 'La ubicación es obligatoria.').max(120),
  acquisition_date: z.string().min(10, 'La fecha de adquisición es obligatoria.'),
  status: z.enum([
    'disponible',
    'prestado',
    'reservado',
    'en_reparacion',
    'extraviado',
    'dado_de_baja',
  ]),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

export const fineManualSchema = z.object({
  reader_id: z.string().uuid('Selecciona un lector válido.'),
  loan_id: z.string().uuid().optional().or(z.literal('')),
  reason: z.enum(['retraso', 'dano', 'extravio', 'otro']),
  description: z.string().trim().min(5, 'Describe el motivo de la multa.').max(500),
  amount: z.coerce
    .number()
    .positive('El importe debe ser mayor a $0.00 USD.')
    .max(5000, 'Importe fuera de rango permitido.'),
  observations: z.string().trim().max(500).optional().or(z.literal('')),
});

export const finePaymentSchema = z.object({
  amount: z.coerce.number().positive('El importe a pagar debe ser mayor a $0.00 USD.'),
  payment_method: z.enum([
    'efectivo_administrativo',
    'transferencia_verificada',
    'otro_comprobado',
  ]),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

export const librarySettingsSchema = z.object({
  library_name: z.string().trim().min(3, 'El nombre de la biblioteca es obligatorio.').max(160),
  address: z.string().trim().min(5, 'La dirección es obligatoria.').max(255),
  phone: z.string().trim().min(7, 'El teléfono es obligatorio.').max(40),
  email: z.string().trim().email('Correo electrónico inválido.'),
  opening_hours: z.string().trim().min(5, 'El horario de atención es obligatorio.').max(120),
  max_loans_per_reader: z.coerce.number().int().min(1).max(20),
  loan_duration_days: z.coerce.number().int().min(1).max(90),
  daily_fine_usd: z.coerce.number().min(0).max(100),
  reservation_pickup_days: z.coerce.number().int().min(1).max(15),
  loan_policies: z.string().trim().min(10, 'Define las políticas de préstamo.'),
  email_notifications_enabled: z.boolean().default(false),
});
