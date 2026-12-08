import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Loader2, Save, User } from 'lucide-react';
import { z } from 'zod';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { changePasswordSchema } from '../../schemas/bibliogestSchemas';
import { authService } from '../../services/authService';
import { ROLE_LABELS, formatDateDDMMAAAA } from '../../utils/formatters';
import { Card, PageHeader, StatusBadge } from '../../components/ui/UiPrimitives';

const profileSchema = z.object({
  full_name: z.string().trim().min(3, 'El nombre completo es obligatorio.'),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
});

type ProfileForm = z.infer<typeof profileSchema>;
type PasswordForm = z.infer<typeof changePasswordSchema>;

export function ProfilePage() {
  const { profile, reader, refreshSession } = useAuth();
  const { showToast } = useToast();
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    values: {
      full_name: profile?.full_name || '',
      phone: profile?.phone || '',
    },
  });

  const passwordForm = useForm<PasswordForm>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });

  const onSaveProfile = async (values: ProfileForm) => {
    if (!profile) return;
    setSavingProfile(true);
    try {
      await authService.updateOwnProfile(profile.id, values.full_name, values.phone || null);
      await refreshSession();
      showToast('Perfil actualizado', 'success');
    } catch (err) {
      showToast('Error al actualizar perfil', 'error', getErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const onChangePassword = async (values: PasswordForm) => {
    setSavingPassword(true);
    try {
      await authService.updatePassword(values.newPassword);
      passwordForm.reset();
      showToast('Contraseña actualizada correctamente', 'success');
    } catch (err) {
      showToast('No se pudo actualizar la contraseña', 'error', getErrorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  };

  if (!profile) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mi Perfil y Seguridad"
        description="Administra tus datos personales y cambia tu contraseña de acceso."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-sky-50 text-biblio-600 flex items-center justify-center">
                <User className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-biblio-900">Información de Cuenta</h2>
                <p className="text-xs text-slate-500">{profile.email}</p>
              </div>
            </div>
            <StatusBadge label={ROLE_LABELS[profile.role_id]} variant="info" />
          </div>

          <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre completo</label>
              <input
                type="text"
                {...profileForm.register('full_name')}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
              {profileForm.formState.errors.full_name && (
                <p className="text-xs text-rose-600 mt-1">{profileForm.formState.errors.full_name.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Teléfono</label>
              <input
                type="text"
                {...profileForm.register('phone')}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            {reader && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600 space-y-1">
                <p><strong>Ficha de Lector vinculada:</strong> {reader.first_name} {reader.last_name}</p>
                <p><strong>Identificación:</strong> {reader.identification}</p>
                <p><strong>Fecha de registro:</strong> {formatDateDDMMAAAA(reader.registered_at)}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Guardar cambios
            </button>
          </form>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="h-10 w-10 rounded-xl bg-sky-50 text-biblio-600 flex items-center justify-center">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-biblio-900">Cambiar Contraseña</h2>
              <p className="text-xs text-slate-500">Mínimo 8 caracteres, una mayúscula y un número.</p>
            </div>
          </div>

          <form onSubmit={passwordForm.handleSubmit(onChangePassword)} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nueva contraseña</label>
              <input
                type="password"
                {...passwordForm.register('newPassword')}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
              {passwordForm.formState.errors.newPassword && (
                <p className="text-xs text-rose-600 mt-1">{passwordForm.formState.errors.newPassword.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Confirmar contraseña</label>
              <input
                type="password"
                {...passwordForm.register('confirmPassword')}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
              {passwordForm.formState.errors.confirmPassword && (
                <p className="text-xs text-rose-600 mt-1">{passwordForm.formState.errors.confirmPassword.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex items-center gap-2 rounded-xl bg-biblio-600 hover:bg-biblio-700 text-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
              Actualizar contraseña
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
