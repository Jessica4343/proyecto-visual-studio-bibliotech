'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  LayoutDashboard,
  Users,
  BookmarkCheck,
  Repeat,
  CircleDollarSign,
  BarChart3,
  ShieldCheck,
  Settings,
  Tags,
  Feather,
  Copy as CopyIcon,
  Search,
  LogOut,
  Menu,
  X,
  Globe,
  Database,
} from 'lucide-react';
import type { SessionUser } from '@/types/models';
import type { StorageMode } from '@/lib/env';

interface AdminShellProps {
  user: SessionUser;
  storageMode: StorageMode;
  children: React.ReactNode;
}

export function AdminShell({ user, storageMode, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');

  const navItems = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, adminOnly: false },
    { href: '/libros', label: 'Libros', icon: BookOpen, adminOnly: false },
    { href: '/ejemplares', label: 'Ejemplares', icon: CopyIcon, adminOnly: false },
    { href: '/autores', label: 'Autores', icon: Feather, adminOnly: false },
    { href: '/categorias', label: 'Categorías', icon: Tags, adminOnly: false },
    { href: '/lectores', label: 'Lectores', icon: Users, adminOnly: false },
    { href: '/prestamos', label: 'Préstamos y Devoluciones', icon: Repeat, adminOnly: false },
    { href: '/reservas', label: 'Reservas', icon: BookmarkCheck, adminOnly: false },
    { href: '/multas', label: 'Multas y Pagos', icon: CircleDollarSign, adminOnly: false },
    { href: '/reportes', label: 'Reportes', icon: BarChart3, adminOnly: false },
    { href: '/auditoria', label: 'Auditoría', icon: ShieldCheck, adminOnly: true },
    { href: '/configuracion', label: 'Configuración', icon: Settings, adminOnly: true },
  ].filter((item) => !item.adminOnly || user.role === 'ADMINISTRADOR');

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  function handleQuickSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = quickSearch.trim();
    if (!q) return;
    router.push(`/libros?search=${encodeURIComponent(q)}`);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-biblio-navy text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <Link href="/dashboard" className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-biblio-primary text-white shadow">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight">BiblioTech</p>
            <p className="text-[11px] text-biblio-sky">Gestión Bibliotecaria</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Cerrar menú lateral"
          className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Menú principal" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                active
                  ? 'bg-biblio-primary text-white shadow-sm'
                  : 'text-slate-200 hover:bg-biblio-navy-light hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        <div className="mt-4 border-t border-white/10 pt-4">
          <Link
            href="/catalogo"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-biblio-sky transition hover:bg-biblio-navy-light"
          >
            <Globe className="h-4 w-4 shrink-0" />
            <span>Portal Catálogo Digital</span>
          </Link>
        </div>
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="rounded-xl bg-biblio-navy-light/70 p-3">
          <p className="truncate text-sm font-semibold">{user.fullName}</p>
          <p className="truncate text-xs text-slate-300">{user.email}</p>
          <span className="mt-2 inline-block rounded-full bg-biblio-sky/20 px-2.5 py-0.5 text-[11px] font-semibold text-biblio-sky">
            {user.role}
          </span>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10"
        >
          <LogOut className="h-4 w-4" />
          Cerrar sesión
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-biblio-bg">
      {/* Sidebar escritorio */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Drawer móvil */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-biblio-navy/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-50 w-72 max-w-[85vw]">{sidebarContent}</aside>
        </div>
      )}

      {/* Área principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-biblio-border bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menú de navegación"
              className="rounded-lg border border-biblio-border p-2 text-biblio-ink hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <form onSubmit={handleQuickSearch} className="relative w-60 sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Buscar libro, autor o ISBN..."
                aria-label="Buscador global de catálogo"
                className="input-field pl-9"
              />
            </form>
          </div>

          <div className="flex items-center gap-3">
            <span
              title={
                storageMode === 'supabase'
                  ? 'Conectado a Supabase PostgreSQL'
                  : 'Credenciales de Supabase no configuradas: operando con almacenamiento persistente local.'
              }
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                storageMode === 'supabase'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              {storageMode === 'supabase' ? 'Supabase PostgreSQL' : 'Modo Local Persistente'}
            </span>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
