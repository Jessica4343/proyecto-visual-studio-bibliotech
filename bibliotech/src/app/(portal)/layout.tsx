import React from 'react';
import Link from 'next/link';
import { BookOpen, User, LayoutDashboard, LogIn } from 'lucide-react';
import { getServerSession } from '@/lib/auth/session';
import { isStaffRole } from '@/lib/rbac/permissions';
import { PortalLogoutButton } from '@/components/layout/PortalLogoutButton';

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await getServerSession();

  return (
    <div className="flex min-h-screen flex-col bg-biblio-bg">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-biblio-navy text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/catalogo" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-biblio-primary text-white">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold tracking-tight">BiblioTech</p>
              <p className="text-[11px] text-biblio-sky">Catálogo Digital de Lectores</p>
            </div>
          </Link>

          <nav aria-label="Navegación del portal" className="flex flex-wrap items-center gap-2 sm:gap-3">
            <Link href="/catalogo" className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-200 hover:bg-white/10 hover:text-white">
              Explorar catálogo
            </Link>
            {user ? (
              <>
                {isStaffRole(user.role) && (
                  <Link href="/dashboard" className="inline-flex items-center gap-1.5 rounded-lg bg-biblio-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-biblio-primary-hover">
                    <LayoutDashboard className="h-3.5 w-3.5" /> Panel Admin
                  </Link>
                )}
                <Link href="/mi-cuenta" className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20">
                  <User className="h-3.5 w-3.5" /> {user.fullName.split(' ')[0]}
                </Link>
                <PortalLogoutButton />
              </>
            ) : (
              <>
                <Link href="/registro" className="rounded-lg px-3 py-1.5 text-xs font-semibold text-biblio-sky hover:bg-white/10">
                  Crear cuenta
                </Link>
                <Link href="/login" className="inline-flex items-center gap-1.5 rounded-lg bg-biblio-primary px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-biblio-primary-hover">
                  <LogIn className="h-3.5 w-3.5" /> Iniciar sesión
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>

      <footer className="border-t border-biblio-border bg-white py-6 text-center text-xs text-biblio-muted">
        BiblioTech — Sistema Integral de Gestión Bibliotecaria · Catálogo Digital en Línea
      </footer>
    </div>
  );
}
