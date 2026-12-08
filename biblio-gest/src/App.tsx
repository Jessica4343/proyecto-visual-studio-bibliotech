import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { MainLayout } from './layouts/MainLayout';
import { ProtectedRoute } from './routes/ProtectedRoute';

import { LoginPage } from './pages/auth/LoginPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { UpdatePasswordPage } from './pages/auth/UpdatePasswordPage';
import { ProfilePage } from './pages/auth/ProfilePage';
import { PublicCatalogPage } from './pages/catalog/PublicCatalogPage';

import { DashboardPage } from './pages/dashboard/DashboardPage';
import { BooksPage } from './pages/books/BooksPage';
import { CategoriesPage } from './pages/categories/CategoriesPage';
import { AuthorsPage } from './pages/authors/AuthorsPage';
import { PublishersPage } from './pages/publishers/PublishersPage';
import { ReadersPage } from './pages/readers/ReadersPage';
import { LoansPage } from './pages/loans/LoansPage';
import { ReturnsPage } from './pages/returns/ReturnsPage';
import { ReservationsPage } from './pages/reservations/ReservationsPage';
import { FinesPage } from './pages/fines/FinesPage';
import { InventoryPage } from './pages/inventory/InventoryPage';
import { ReportsPage } from './pages/reports/ReportsPage';
import { NotificationsPage } from './pages/notifications/NotificationsPage';
import { UsersPage } from './pages/users/UsersPage';
import { SettingsPage } from './pages/settings/SettingsPage';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            {/* Rutas públicas */}
            <Route path="/catalogo" element={<PublicCatalogPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/recuperar-clave" element={<ForgotPasswordPage />} />
            <Route path="/actualizar-clave" element={<UpdatePasswordPage />} />

            {/* Rutas protegidas dentro del layout BiblioGest */}
            <Route
              element={
                <ProtectedRoute>
                  <MainLayout />
                </ProtectedRoute>
              }
            >
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'librarian']}>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/libros"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'librarian']}>
                    <BooksPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/categorias"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'librarian']}>
                    <CategoriesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/autores"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'librarian']}>
                    <AuthorsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/editoriales"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'librarian']}>
                    <PublishersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/lectores"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'librarian']}>
                    <ReadersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/prestamos"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'librarian', 'reader']}>
                    <LoansPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/devoluciones"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'librarian']}>
                    <ReturnsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reservas"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'librarian', 'reader']}>
                    <ReservationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/multas"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'librarian', 'reader']}>
                    <FinesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/inventario"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'librarian']}>
                    <InventoryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reportes"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'librarian']}>
                    <ReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/notificaciones"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'librarian', 'reader']}>
                    <NotificationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/usuarios"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <UsersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/configuracion"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/perfil" element={<ProfilePage />} />
            </Route>

            {/* Raíz dirige al Catálogo Público */}
            <Route path="/" element={<Navigate to="/catalogo" replace />} />
            <Route path="*" element={<Navigate to="/catalogo" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
