import React, { useEffect, useState } from 'react';
import { Loader2, Plus, ShieldCheck, UserCog } from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { authService } from '../../services/authService';
import { settingsAndAdminService } from '../../services/settingsAndAdminService';
import type { AuditLog, Profile, UserRole } from '../../types/bibliogest';
import { ROLE_LABELS, formatDateTimeGuayaquil } from '../../utils/formatters';
import { Card, Modal, PageHeader, StatusBadge } from '../../components/ui/UiPrimitives';

export function UsersPage() {
  const { showToast } = useToast();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [roleId, setRoleId] = useState<UserRole>('librarian');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [p, logs] = await Promise.all([
        settingsAndAdminService.listProfiles(),
        settingsAndAdminService.listAuditLogs(40),
      ]);
      setProfiles(p);
      setAuditLogs(logs);
    } catch (err) {
      showToast('Error al cargar usuarios', 'error', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || password.length < 8) {
      showToast('Completa nombre, correo y contraseña (mín. 8 caracteres)', 'warning');
      return;
    }

    setSaving(true);
    try {
      const res = await authService.adminCreateUserAccount({
        email,
        password,
        fullName,
        roleId,
        phone,
      });
      showToast(
        'Cuenta creada correctamente',
        'success',
        res.requiresEmailConfirmation
          ? 'El usuario debe confirmar su correo en Supabase Auth para iniciar sesión.'
          : 'El usuario ya puede iniciar sesión.'
      );
      setCreateOpen(false);
      setFullName('');
      setEmail('');
      setPhone('');
      setPassword('');
      await loadData();
    } catch (err) {
      showToast('Error al crear usuario', 'error', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRoleOrStatusChange = async (user: Profile, nextRole: UserRole, nextActive: boolean) => {
    try {
      await settingsAndAdminService.updateUserRoleAndStatus({
        profileId: user.id,
        roleId: nextRole,
        isActive: nextActive,
      });
      showToast(`Cuenta de ${user.full_name} actualizada`, 'success');
      await loadData();
    } catch (err) {
      showToast('Error al actualizar usuario', 'error', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administración de Usuarios y Seguridad"
        description="Módulo exclusivo para Administradores: gestión de bibliotecarios, lectores, roles y registro de auditoría."
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white px-4 py-2.5 text-sm font-semibold"
          >
            <Plus className="h-4 w-4" /> Crear Usuario
          </button>
        }
      />

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-biblio-600" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Usuario</th>
                  <th className="px-4 py-3">Correo</th>
                  <th className="px-4 py-3">Rol</th>
                  <th className="px-4 py-3 text-center">Estado</th>
                  <th className="px-4 py-3 text-right">Habilitación</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {profiles.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-biblio-900 flex items-center gap-2">
                      <UserCog className="h-4 w-4 text-biblio-600" />
                      {u.full_name}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{u.email}</td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role_id}
                        onChange={(e) => handleRoleOrStatusChange(u, e.target.value as UserRole, u.is_active)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs bg-white font-medium"
                      >
                        <option value="admin">Administrador</option>
                        <option value="librarian">Bibliotecario</option>
                        <option value="reader">Lector</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <StatusBadge label={u.is_active ? 'Activo' : 'Inactivo'} variant={u.is_active ? 'success' : 'danger'} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleRoleOrStatusChange(u, u.role_id, !u.is_active)}
                        className="rounded-lg border px-2.5 py-1 font-semibold hover:bg-slate-100"
                      >
                        {u.is_active ? 'Desactivar' : 'Activar'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Auditoría de acciones administrativas */}
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b bg-slate-50 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-biblio-600" />
          <h2 className="text-sm font-bold text-biblio-900">Registro de Auditoría (Acciones Sensibles)</h2>
        </div>
        <div className="overflow-x-auto max-h-72">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b uppercase text-slate-500 sticky top-0">
              <tr>
                <th className="px-4 py-2.5">Fecha y Hora</th>
                <th className="px-4 py-2.5">Rol Actor</th>
                <th className="px-4 py-2.5">Acción</th>
                <th className="px-4 py-2.5">Entidad</th>
                <th className="px-4 py-2.5">Detalles</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2 text-slate-500 whitespace-nowrap">{formatDateTimeGuayaquil(log.created_at)}</td>
                  <td className="px-4 py-2 font-medium">{log.actor_role ? ROLE_LABELS[log.actor_role] || log.actor_role : '-'}</td>
                  <td className="px-4 py-2 font-mono font-semibold text-biblio-900">{log.action}</td>
                  <td className="px-4 py-2">{log.entity_type}</td>
                  <td className="px-4 py-2 font-mono text-[11px] text-slate-600">{JSON.stringify(log.details || {})}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Registrar Nueva Cuenta de Usuario">
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre completo *</label>
            <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Correo electrónico *</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Rol asignado *</label>
              <select value={roleId} onChange={(e) => setRoleId(e.target.value as UserRole)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
                <option value="librarian">Bibliotecario</option>
                <option value="reader">Lector</option>
                <option value="admin">Administrador</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Teléfono</label>
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contraseña temporal *</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 8 caracteres" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Cancelar</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-biblio-900 text-white px-4 py-2 text-xs font-semibold">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Crear Cuenta
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
