import type { Metadata } from 'next';
import './globals.css';
import { ToastProvider } from '@/components/ui/ToastProvider';

export const metadata: Metadata = {
  title: 'BiblioTech — Sistema Integral de Gestión Bibliotecaria',
  description:
    'Plataforma profesional para gestión de catálogo bibliográfico, ejemplares, lectores, préstamos, reservas, multas y analítica.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-biblio-bg text-biblio-ink font-sans">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-biblio-navy focus:px-4 focus:py-2 focus:text-white"
        >
          Ir al contenido principal
        </a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
