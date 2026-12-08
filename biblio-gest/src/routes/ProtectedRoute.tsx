import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { authService } from '../services/authService';
import type { UserRole } from '../types/bibliogest';

export function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}) {
  const { loading, profile, role, isConfigured } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3 text-biblio-900">
          <Loader2 className="h-8 w-8 animate-spin text-biblio-600" />
          <p className="text-sm font-medium">Verificando sesión y permisos...</p>
        </div>
      </div>
    );
  }

  if (!isConfigured) {
    return <Navigate to="/login" replace />;
  }

  if (!profile || !role) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to={authService.getDefaultRouteForRole(role)} replace />;
  }

  return <>{children}</>;
}
