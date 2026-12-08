import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { authService } from '../services/authService';
import { settingsAndAdminService } from '../services/settingsAndAdminService';
import type { LibrarySettings, Profile, Reader, UserRole } from '../types/bibliogest';

interface AuthContextValue {
  isConfigured: boolean;
  loading: boolean;
  profile: Profile | null;
  reader: Reader | null;
  role: UserRole | null;
  librarySettings: LibrarySettings | null;
  login: (email: string, password: string) => Promise<Profile>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  refreshSettings: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState<boolean>(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [reader, setReader] = useState<Reader | null>(null);
  const [librarySettings, setLibrarySettings] = useState<LibrarySettings | null>(null);

  const refreshSettings = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    try {
      const settings = await settingsAndAdminService.getLibrarySettings();
      setLibrarySettings(settings);
    } catch {
      // Silencioso si las tablas aún no han sido migradas
    }
  }, []);

  const refreshSession = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setProfile(null);
      setReader(null);
      setLoading(false);
      return;
    }

    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session?.user) {
        setProfile(null);
        setReader(null);
        return;
      }
      const state = await authService.getSessionState(data.session.user.id);
      if (!state || !state.profile.is_active) {
        setProfile(null);
        setReader(null);
        return;
      }
      setProfile(state.profile);
      setReader(state.reader);
    } catch {
      setProfile(null);
      setReader(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
    refreshSettings();

    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setProfile(null);
        setReader(null);
        setLoading(false);
      } else {
        authService
          .getSessionState(session.user.id)
          .then((state) => {
            if (state?.profile.is_active) {
              setProfile(state.profile);
              setReader(state.reader);
            } else {
              setProfile(null);
              setReader(null);
            }
          })
          .finally(() => setLoading(false));
      }
    });

    return () => {
      subscription.subscription.unsubscribe();
    };
  }, [refreshSession, refreshSettings]);

  const login = async (email: string, password: string): Promise<Profile> => {
    const state = await authService.login(email, password);
    setProfile(state.profile);
    setReader(state.reader);
    await refreshSettings();
    return state.profile;
  };

  const logout = async () => {
    if (isSupabaseConfigured) {
      await authService.logout();
    }
    setProfile(null);
    setReader(null);
  };

  return (
    <AuthContext.Provider
      value={{
        isConfigured: isSupabaseConfigured,
        loading,
        profile,
        reader,
        role: profile?.role_id || null,
        librarySettings,
        login,
        logout,
        refreshSession,
        refreshSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe utilizarse dentro de AuthProvider.');
  return ctx;
}
