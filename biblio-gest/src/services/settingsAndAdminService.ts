import { requireSupabase } from '../lib/supabase';
import type { AuditLog, LibrarySettings, NotificationItem, Profile, UserRole } from '../types/bibliogest';

export const settingsAndAdminService = {
  // ---------------- CONFIGURACIÓN DE BIBLIOTECA ----------------
  async getLibrarySettings(): Promise<LibrarySettings> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('library_settings')
      .select('*')
      .eq('id', 1)
      .single();

    if (error) throw new Error(error.message);
    return data as LibrarySettings;
  },

  async updateLibrarySettings(payload: Partial<LibrarySettings>): Promise<LibrarySettings> {
    const sb = requireSupabase();
    const { data: userRes } = await sb.auth.getUser();

    const { data, error } = await sb
      .from('library_settings')
      .update({
        ...payload,
        updated_by: userRes.user?.id || null,
      })
      .eq('id', 1)
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return data as LibrarySettings;
  },

  // ---------------- USUARIOS Y ROLES ----------------
  async listProfiles(): Promise<Profile[]> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    return (data || []) as Profile[];
  },

  async updateUserRoleAndStatus(params: {
    profileId: string;
    roleId: UserRole;
    isActive: boolean;
    fullName?: string;
  }) {
    const sb = requireSupabase();
    const { data, error } = await sb.rpc('admin_manage_user_role', {
      p_profile_id: params.profileId,
      p_role_id: params.roleId,
      p_is_active: params.isActive,
      p_full_name: params.fullName || null,
    });
    if (error) throw new Error(error.message);
    return data;
  },

  // ---------------- NOTIFICACIONES ----------------
  async listNotifications(): Promise<NotificationItem[]> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw new Error(error.message);
    return (data || []) as NotificationItem[];
  },

  async markNotificationRead(id: string): Promise<void> {
    const sb = requireSupabase();
    const { error } = await sb.from('notifications').update({ is_read: true }).eq('id', id);
    if (error) throw new Error(error.message);
  },

  async markAllNotificationsRead(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    const sb = requireSupabase();
    const { error } = await sb.from('notifications').update({ is_read: true }).in('id', ids);
    if (error) throw new Error(error.message);
  },

  // ---------------- AUDITORÍA ----------------
  async listAuditLogs(limit = 100): Promise<AuditLog[]> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw new Error(error.message);
    return (data || []) as AuditLog[];
  },
};
