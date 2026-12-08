'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, ArrowLeft } from 'lucide-react';
import { forgotPasswordSchema } from '@/validators/schemas';
import { z } from 'zod';

type RecoverFormValues = z.infer<typeof forgotPasswordSchema>;

export default function RecoverPasswordPage() {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RecoverFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  async function onSubmit(values: RecoverFormValues) {
    setFeedback(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/recover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Error procesando la solicitud.');
        return;
      }
      setFeedback(data.message);
    } catch {
      setErrorMsg('No se pudo conectar con el servidor.');
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-biblio-navy via-biblio-navy-light to-slate-900 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-elevated">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-biblio-primary text-white">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-biblio-ink">Recuperar contraseña</h1>
            <p className="text-xs text-biblio-muted">Ingresa tu correo electrónico registrado</p>
          </div>
        </div>

        {errorMsg && (
          <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {errorMsg}
          </div>
        )}
        {feedback && (
          <div role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            {feedback}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="recover-email" className="mb-1 block text-sm font-medium text-biblio-ink">
              Correo electrónico
            </label>
            <input
              id="recover-email"
              type="email"
              {...register('email')}
              className="input-field"
              placeholder="usuario@bibliotech.edu"
            />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
          </div>
          <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-2.5">
            {isSubmitting ? 'Enviando solicitud...' : 'Enviar instrucciones'}
          </button>
        </form>

        <div className="mt-6 border-t border-biblio-border pt-4">
          <Link href="/login" className="inline-flex items-center gap-2 text-sm font-medium text-biblio-primary hover:underline">
            <ArrowLeft className="h-4 w-4" />
            Volver al inicio de sesión
          </Link>
        </div>
      </div>
    </div>
  );
}
