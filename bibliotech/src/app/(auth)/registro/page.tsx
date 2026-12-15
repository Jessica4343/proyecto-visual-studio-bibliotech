'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen, UserPlus } from 'lucide-react';
import { registerReaderSchema } from '@/validators/schemas';
import {
  onDigitsOnlyInput,
  onDigitsOnlyKeyDown,
  onLettersOnlyInput,
  onLettersOnlyKeyDown,
} from '@/lib/inputFilters';
import { z } from 'zod';

type RegisterFormValues = z.infer<typeof registerReaderSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [verificationMsg, setVerificationMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerReaderSchema),
  });

  async function onSubmit(values: RegisterFormValues) {
    setServerError(null);
    setVerificationMsg(null);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || 'No se pudo completar el registro.');
        return;
      }
      if (data.requiresEmailVerification) {
        setVerificationMsg(
          'Cuenta creada. Revisa tu bandeja de correo electrónico para confirmar tu dirección antes de iniciar sesión.'
        );
        return;
      }
      router.push('/catalogo');
      router.refresh();
    } catch {
      setServerError('Error de conexión con el servidor.');
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-biblio-navy via-biblio-navy-light to-slate-900 px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl bg-white p-8 shadow-elevated">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-biblio-primary text-white">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-biblio-ink">Registro de Lector</h1>
            <p className="text-xs text-biblio-muted">Crea tu cuenta para reservar libros y consultar tu historial</p>
          </div>
        </div>

        {serverError && (
          <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {serverError}
          </div>
        )}
        {verificationMsg && (
          <div role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
            {verificationMsg}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 gap-4 sm:grid-cols-2" autoComplete="off" noValidate>
          <div className="sm:col-span-2">
            <label htmlFor="fullName" className="mb-1 block text-sm font-medium text-biblio-ink">
              Nombre completo * <span className="text-xs font-normal text-biblio-muted">(solo letras)</span>
            </label>
            <input
              id="fullName"
              type="text"
              autoComplete="off"
              onKeyDown={onLettersOnlyKeyDown}
              onInput={onLettersOnlyInput}
              {...register('fullName')}
              className="input-field"
              placeholder="Ej. Sofía Mendoza"
            />
            {errors.fullName && <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>}
          </div>

          <div>
            <label htmlFor="documentId" className="mb-1 block text-sm font-medium text-biblio-ink">
              Documento de identidad * <span className="text-xs font-normal text-biblio-muted">(solo números)</span>
            </label>
            <input
              id="documentId"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={20}
              onKeyDown={onDigitsOnlyKeyDown}
              onInput={onDigitsOnlyInput}
              {...register('documentId')}
              className="input-field"
              placeholder="1723456789"
            />
            {errors.documentId && <p className="mt-1 text-xs text-red-600">{errors.documentId.message}</p>}
          </div>

          <div>
            <label htmlFor="phone" className="mb-1 block text-sm font-medium text-biblio-ink">
              Teléfono <span className="text-xs font-normal text-biblio-muted">(solo números)</span>
            </label>
            <input
              id="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              maxLength={15}
              onKeyDown={onDigitsOnlyKeyDown}
              onInput={onDigitsOnlyInput}
              {...register('phone')}
              className="input-field"
              placeholder="0991234567"
            />
            {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="email" className="mb-1 block text-sm font-medium text-biblio-ink">
              Correo electrónico *
            </label>
            <input id="email" type="email" {...register('email')} className="input-field" placeholder="lector@correo.com" />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="address" className="mb-1 block text-sm font-medium text-biblio-ink">
              Dirección
            </label>
            <input id="address" type="text" {...register('address')} className="input-field" placeholder="Av. Principal y Calle 10" />
          </div>

          <div>
            <label htmlFor="password" className="mb-1 block text-sm font-medium text-biblio-ink">
              Contraseña *
            </label>
            <input id="password" type="password" {...register('password')} className="input-field" placeholder="Mín. 8 chars, 1 mayús, 1 núm" />
            {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
          </div>

          <div>
            <label htmlFor="confirmPassword" className="mb-1 block text-sm font-medium text-biblio-ink">
              Confirmar contraseña *
            </label>
            <input id="confirmPassword" type="password" {...register('confirmPassword')} className="input-field" placeholder="Repita la contraseña" />
            {errors.confirmPassword && <p className="mt-1 text-xs text-red-600">{errors.confirmPassword.message}</p>}
          </div>

          <div className="sm:col-span-2 pt-2">
            <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-2.5">
              <UserPlus className="h-4 w-4" />
              {isSubmitting ? 'Registrando cuenta...' : 'Crear cuenta de lector'}
            </button>
          </div>
        </form>

        <div className="mt-6 flex items-center justify-center border-t border-biblio-border pt-4 text-sm">
          <Link href="/login" className="font-semibold text-biblio-primary hover:underline">
            ¿Ya tienes cuenta? Iniciar sesión
          </Link>
        </div>
      </div>
    </div>
  );
}
