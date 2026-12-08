'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen, Lock, Mail, ArrowRight } from 'lucide-react';
import { loginSchema } from '@/validators/schemas';
import { z } from 'zod';

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginFormValues) {
    setServerError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || 'No se pudo iniciar sesión.');
        return;
      }

      const meRes = await fetch('/api/auth/me');
      const meData = await meRes.json();
      const role = meData.user?.role;
      if (role === 'ADMINISTRADOR' || role === 'BIBLIOTECARIO') {
        router.push('/dashboard');
      } else {
        router.push('/catalogo');
      }
      router.refresh();
    } catch {
      setServerError('Error de conexión con el servidor.');
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-biblio-navy via-biblio-navy-light to-slate-900 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-elevated">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-biblio-primary text-white shadow">
            <BookOpen className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-biblio-ink">BiblioTech</h1>
          <p className="mt-1 text-sm text-biblio-muted">Sistema Integral de Gestión Bibliotecaria</p>
        </div>

        {serverError && (
          <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-medium text-biblio-ink">
              Correo electrónico
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="usuario@bibliotech.edu"
                {...register('email')}
                className="input-field pl-9"
              />
            </div>
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="password" className="block text-sm font-medium text-biblio-ink">
                Contraseña
              </label>
              <Link href="/recuperar-contrasena" className="text-xs font-medium text-biblio-primary hover:underline">
                ¿Olvidaste tu contraseña?
              </Link>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                {...register('password')}
                className="input-field pl-9"
              />
            </div>
            {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
          </div>

          <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-2.5">
            {isSubmitting ? 'Verificando acceso...' : 'Iniciar sesión'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-6 rounded-xl border border-slate-200 bg-biblio-bg p-3.5 text-xs text-biblio-muted">
          <p className="font-semibold text-biblio-ink">Accesos rápidos de evaluación (Modo Local):</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setValue('email', 'admin@bibliotech.edu');
                setValue('password', 'Admin1234!');
              }}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-medium text-biblio-navy hover:border-biblio-primary"
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => {
                setValue('email', 'bibliotecario@bibliotech.edu');
                setValue('password', 'Biblio1234!');
              }}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-medium text-biblio-navy hover:border-biblio-primary"
            >
              Bibliotecario
            </button>
            <button
              type="button"
              onClick={() => {
                setValue('email', 'ana.paredes@demo.bibliotech.local');
                setValue('password', 'Lector1234!');
              }}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-medium text-biblio-navy hover:border-biblio-primary"
            >
              Lector
            </button>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-biblio-border pt-4 text-sm">
          <Link href="/catalogo" className="font-medium text-biblio-muted hover:text-biblio-ink">
            Explorar catálogo
          </Link>
          <Link href="/registro" className="font-semibold text-biblio-primary hover:underline">
            Registrarme como lector
          </Link>
        </div>
      </div>
    </div>
  );
}
