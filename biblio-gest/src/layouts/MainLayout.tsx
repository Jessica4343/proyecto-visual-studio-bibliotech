import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  BookCopy,
  BookOpen,
  Building2,
  CalendarClock,
  DollarSign,
  FolderTree,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  RotateCcw,
  Settings,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { cn } from '../lib/utils';
import { settingsAndAdminService } from '../services/settingsAndAdminService';
import { ROLE_LABELS } from '../utils/formatters';
import type { UserRole } from '../types/bibliogest';

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', icon: <LayoutDashboard className="h-4 w-4" />, roles: ['admin', 'librarian'] },
  { label: 'Catálogo', to: '/catalogo', icon: <Globe className="h-4 w-4" />, roles: ['reader'] },
  { label: 'Libros', to: '/libros', icon: <BookOpen className="h-4 w-4" />, roles: ['admin', 'librarian'] },
  { label: 'Categorías', to: '/categorias', icon: <FolderTree className="h-4 w-4" />, roles: ['admin', 'librarian'] },
  { label: 'Autores', to: '/autores', icon: <UserCheck className="h-4 w-4" />, roles: ['admin', 'librarian'] },
  { label: 'Editoriales', to: '/editoriales', icon: <Building2 className="h-4 w-4" />, roles: ['admin', 'librarian'] },
  { label: 'Lectores', to: '/lectores', icon: <Users className="h-4 w-4" />, roles: ['admin', 'librarian'] },
  { label: 'Préstamos', to: '/prestamos', icon: <ArrowLeftRight className="h-4 w-4" />, roles: ['admin', 'librarian', 'reader'] },
  { label: 'Devoluciones', to: '/devoluciones', icon: <RotateCcw className="h-4 w-4" />, roles: ['admin', 'librarian'] },
  { label: 'Reservas', to: '/reservas', icon: <CalendarClock className="h-4 w-4" />, roles: ['admin', 'librarian', 'reader'] },
  { label: 'Multas', to: '/multas', icon: <DollarSign className="h-4 w-4" />, roles: ['admin', 'librarian', 'reader'] },
  { label: 'Inventario', to: '/inventario', icon: <BookCopy className="h-4 w-4" />, roles: ['admin', 'librarian'] },
  { label: 'Reportes', to: '/reportes', icon: <BarChart3 className="h-4 w-4" />, roles: ['admin', 'librarian'] },
  { label: 'Usuarios', to: '/usuarios', icon: <UserCog className="h-4 w-4" />, roles: ['admin'] },
  { label: 'Configuración', to: '/configuracion', icon: <Settings className="h-4 w-4" />, roles: ['admin'] },
];

export function MainLayout() {
  const { profile, role, librarySettings, logout, isConfigured } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  useEffect(() => {
    if (!isConfigured || !profile) return;
    settingsAndAdminService
      .listNotifications()
      .then((list) => setUnreadNotifications(list.filter((n) => !n.is_read).length))
      .catch(() => {});
  }, [isConfigured, profile]);

  const visibleNav = NAV_ITEMS.filter((item) => (role ? item.roles.includes(role) : false));

  const handleLogout = async () => {
    try {
      await logout();
      showToast('Sesión cerrada correctamente', 'info');
      navigate('/login');
    } catch {
      showToast('No se pudo cerrar la sesión', 'error');
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Overlay móvil */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-biblio-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Menú Lateral */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-64 bg-biblio-900 text-white flex flex-col transition-transform duration-200 lg:static lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-biblio-800">
          <Link to="/" className="flex items-center gap-3 min-w-0">
            {librarySettings?.logo_url ? (
              <img
                src={librarySettings.logo_url}
                alt="Logo"
                className="h-9 w-9 rounded-xl object-cover bg-white p-0.5 shrink-0"
              />
            ) : (
              <div className="h-9 w-9 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center shrink-0">
                <BookOpen className="h-5 w-5 text-sky-300" />
              </div>
            )}
            <div className="min-w-0">
              <p className="font-bold text-base tracking-tight truncate">BiblioGest</p>
              <p className="text-[11px] text-sky-200/80 truncate">Gestión Bibliotecaria</p>
            </div>
          </Link>
          <button
            type="button"
            className="lg:hidden text-sky-200 hover:text-white"
            onClick={() => setSidebarOpen(false)}
            aria-label="Cerrar menú"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 no-scrollbar">
          {visibleNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-biblio-600 text-white shadow-sm'
                    : 'text-sky-100/85 hover:bg-biblio-800 hover:text-white'
                )
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-biblio-800 p-3 space-y-1">
          <NavLink
            to="/catalogo"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-medium text-sky-200 hover:bg-biblio-800 hover:text-white"
          >
            <Globe className="h-4 w-4" />
            <span>Catálogo Público</span>
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-200 hover:bg-rose-500/20 hover:text-white transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Área Principal */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/95 backdrop-blur px-4 sm:px-6 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Abrir menú"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-xs font-semibold text-biblio-700">
                {librarySettings?.library_name || 'BiblioGest — Biblioteca Central'}
              </p>
              <p className="text-[11px] text-slate-500">Ecuador • Moneda USD • Zona America/Guayaquil</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/notificaciones"
              className="relative rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 hover:text-biblio-700"
              title="Notificaciones"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-[1rem] px-1 rounded-full bg-biblio-600 text-[10px] font-bold text-white flex items-center justify-center">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </Link>

            <Link
              to="/perfil"
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 hover:bg-sky-50 transition-colors"
            >
              <div className="h-7 w-7 rounded-full bg-biblio-900 text-white text-xs font-bold flex items-center justify-center">
                {profile?.full_name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-slate-900 leading-tight">
                  {profile?.full_name || 'Usuario'}
                </p>
                <p className="text-[11px] text-biblio-700 font-medium leading-tight">
                  {role ? ROLE_LABELS[role] : 'Sin rol'}
                </p>
              </div>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
