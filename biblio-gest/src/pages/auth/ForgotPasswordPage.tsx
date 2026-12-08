import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, KeyRound, Loader2, MailCheck } from 'lucide-react';
import { z } from 'zod';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { forgotPasswordSchema } from '../../schemas/bibliogestSchemas';
import { authService } from '../../services/authService';
import { Card } from '../../components/ui/UiPrimitives';

type ForgotForm = z.infer<typeof forgotPasswordSchema>;

export function ForgotPasswordPage() {
  const { showToast } = useToast();
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const form = useForm<ForgotForm>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (values: ForgotForm) => {
    setLoading(true);
    try {
      await authService.requestPasswordReset(values.email);
      setSent(true);
      showToast('Correo de recuperación enviado', 'success');
    } catch (err) {
      showToast('Error al enviar recuperación', 'error', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <Card className="max-w-md w-full p-8">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-biblio-600 hover:underline mb-6">
          <ArrowLeft className="h-4 w-4" /> Volver al inicio de sesión
        </Link>

        {sent ? (
          <div className="text-center space-y-3">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <MailCheck className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-biblio-900">Revisa tu correo</h1>
            <p className="text-sm text-slate-600">
              Si la dirección ingresada existe en BiblioGest, recibirás un enlace seguro para restablecer tu contraseña.
            </p>
          </div>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-sky-50 text-biblio-600 flex items-center justify-center">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-biblio-900">Recuperar contraseña</h1>
                <p className="text-xs text-slate-500">Enviaremos un enlace de restablecimiento vía Supabase Auth.</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Correo electrónico</label>
              <input
                type="email"
                {...form.register('email')}
                placeholder="usuario@biblioteca.ec"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              {form.formState.errors.email && (
                <p className="text-xs text-rose-600 mt-1">{form.formState.errors.email.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white font-semibold py-2.5 text-sm disabled:opacity-50"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Enviar enlace de recuperación
            </button>
          </form>
        )}
      </Card>
    </div>
  );
}
