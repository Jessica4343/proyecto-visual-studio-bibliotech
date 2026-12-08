import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Loader2 } from 'lucide-react';
import { z } from 'zod';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { changePasswordSchema } from '../../schemas/bibliogestSchemas';
import { authService } from '../../services/authService';
import { Card } from '../../components/ui/UiPrimitives';

type UpdatePassForm = z.infer<typeof changePasswordSchema>;

export function UpdatePasswordPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const form = useForm<UpdatePassForm>({
    resolver: zodResolver(changePasswordSchema),
  });

  const onSubmit = async (values: UpdatePassForm) => {
    setLoading(true);
    try {
      await authService.updatePassword(values.newPassword);
      showToast('Contraseña actualizada correctamente', 'success');
      navigate('/login');
    } catch (err) {
      showToast('No se pudo cambiar la contraseña', 'error', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <Card className="max-w-md w-full p-8">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-sky-50 text-biblio-600 flex items-center justify-center">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-biblio-900">Definir nueva contraseña</h1>
              <p className="text-xs text-slate-500">Ingresa tu nueva clave de acceso.</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nueva contraseña</label>
            <input
              type="password"
              {...form.register('newPassword')}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            {form.formState.errors.newPassword && (
              <p className="text-xs text-rose-600 mt-1">{form.formState.errors.newPassword.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Confirmar contraseña</label>
            <input
              type="password"
              {...form.register('confirmPassword')}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            {form.formState.errors.confirmPassword && (
              <p className="text-xs text-rose-600 mt-1">{form.formState.errors.confirmPassword.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white font-semibold py-2.5 text-sm disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Guardar contraseña
          </button>
        </form>
      </Card>
    </div>
  );
}
