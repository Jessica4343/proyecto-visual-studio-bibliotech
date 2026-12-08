import { createClient } from '@supabase/supabase-js';
import { requireSupabase, supabaseAnonKey, supabaseUrl } from '../lib/supabase';
import type { Profile, Reader, UserRole } from '../types/bibliogest';

export interface AuthSessionState {
  profile: Profile;
  reader: Reader | null;
}

export const authService = {
  async login(email: string, password: string): Promise<AuthSessionState> {
    const sb = requireSupabase();
    const { data, error } = await sb.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) {
      throw new Error(
        error.message.includes('Invalid login credentials')
          ? 'Correo o contraseña incorrectos.'
          : error.message
      );
    }
    if (!data.user) {
      throw new Error('No se pudo iniciar sesión.');
    }

    const sessionState = await this.getSessionState(data.user.id);
    if (!sessionState) {
      await sb.auth.signOut();
      throw new Error('Tu cuenta no posee un perfil válido en BiblioGest.');
    }
    if (!sessionState.profile.is_active) {
      await sb.auth.signOut();
      throw new Error('Tu cuenta ha sido desactivada. Contacta al Administrador.');
    }
    return sessionState;
  },

  async registerReaderAccount(params: {
    email: string;
    password: string;
    fullName: string;
    identification: string;
    phone: string;
    address: string;
    readerType?: 'estudiante' | 'docente' | 'administrativo' | 'publico_general';
  }) {
    const sb = requireSupabase();
    const normalizedEmail = params.email.trim().toLowerCase();

    const { data, error } = await sb.auth.signUp({
      email: normalizedEmail,
      password: params.password,
      options: {
        data: {
          full_name: params.fullName.trim(),
          // Nota: el trigger de PostgreSQL ignora cualquier rol enviado y fuerza siempre 'reader'
        },
      },
    });

    if (error) throw new Error(error.message);

    // Si hay sesión activa inmediata, asegurar registro en readers si aún no existe
    if (data.session && data.user) {
      const nameParts = params.fullName.trim().split(/\s+/);
      const firstName = nameParts[0] || params.fullName.trim();
      const lastName = nameParts.slice(1).join(' ') || 'Lector';

      const { data: existingReader } = await sb
        .from('readers')
        .select('id')
        .eq('profile_id', data.user.id)
        .maybeSingle();

      if (!existingReader) {
        await sb.from('readers').insert({
          profile_id: data.user.id,
          identification: params.identification.trim(),
          first_name: firstName,
          last_name: lastName,
          email: normalizedEmail,
          phone: params.phone.trim(),
          address: params.address.trim(),
          reader_type: params.readerType || 'publico_general',
          is_active: true,
        });
      }
    }

    return data;
  },

  async logout(): Promise<void> {
    const sb = requireSupabase();
    const { error } = await sb.auth.signOut();
    if (error) throw new Error(error.message);
  },

  async requestPasswordReset(email: string): Promise<void> {
    const sb = requireSupabase();
    const redirectTo = `${window.location.origin}/actualizar-clave`;
    const { error } = await sb.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo,
    });
    if (error) throw new Error(error.message);
  },

  async updatePassword(newPassword: string): Promise<void> {
    const sb = requireSupabase();
    const { error } = await sb.auth.updateUser({ password: newPassword });
    if (error) throw new Error(error.message);
  },

  async getSessionState(userId?: string): Promise<AuthSessionState | null> {
    const sb = requireSupabase();
    let uid = userId;
    if (!uid) {
      const { data } = await sb.auth.getUser();
      uid = data.user?.id;
    }
    if (!uid) return null;

    const { data: profile, error: profError } = await sb
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();

    if (profError || !profile) return null;

    const { data: reader } = await sb
      .from('readers')
      .select('*')
      .eq('profile_id', uid)
      .maybeSingle();

    return {
      profile: profile as Profile,
      reader: (reader as Reader) || null,
    };
  },

  async updateOwnProfile(profileId: string, fullName: string, phone: string | null): Promise<Profile> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('profiles')
      .update({ full_name: fullName.trim(), phone: phone?.trim() || null })
      .eq('id', profileId)
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return data as Profile;
  },

  /**
   * Crea una cuenta en Supabase Auth usando un cliente aislado sin persistencia de sesión
   * para no cerrar la sesión del Administrador actual, y luego asigna el rol vía RPC seguro.
   */
  async adminCreateUserAccount(params: {
    email: string;
    password: string;
    fullName: string;
    roleId: UserRole;
    phone?: string;
  }) {
    const sb = requireSupabase();
    if (!supabaseUrl || !supabaseAnonKey) {
      throw new Error('Configuración de Supabase incompleta.');
    }

    const isolatedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: signUpData, error: signUpError } = await isolatedClient.auth.signUp({
      email: params.email.trim().toLowerCase(),
      password: params.password,
      options: {
        data: { full_name: params.fullName.trim() },
      },
    });

    if (signUpError) throw new Error(signUpError.message);
    if (!signUpData.user) {
      throw new Error('No se pudo crear el usuario en Supabase Auth.');
    }

    const { error: rpcError } = await sb.rpc('admin_manage_user_role', {
      p_profile_id: signUpData.user.id,
      p_role_id: params.roleId,
      p_is_active: true,
      p_full_name: params.fullName.trim(),
    });

    if (rpcError) throw new Error(rpcError.message);

    if (params.phone?.trim()) {
      await sb
        .from('profiles')
        .update({ phone: params.phone.trim() })
        .eq('id', signUpData.user.id);
    }

    return {
      userId: signUpData.user.id,
      requiresEmailConfirmation: !signUpData.session,
    };
  },

  // Utilidades de permisos RBAC
  isStaff(role?: UserRole | null): boolean {
    return role === 'admin' || role === 'librarian';
  },

  isAdmin(role?: UserRole | null): boolean {
    return role === 'admin';
  },

  getDefaultRouteForRole(role: UserRole): string {
    if (role === 'reader') return '/catalogo';
    return '/dashboard';
  },
};
