import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getErrorMessage(error: unknown, fallback = 'Ocurrió un error inesperado.'): string {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  if (error instanceof Error) {
    // Nunca exponer detalles internos sensibles o trazas de BD en la UI
    const msg = error.message || fallback;
    if (msg.includes('JWT') || msg.includes('apikey')) {
      return 'Sesión inválida o credenciales de acceso expiradas. Inicia sesión nuevamente.';
    }
    return msg;
  }
  if (typeof error === 'object' && 'message' in error && typeof (error as { message: unknown }).message === 'string') {
    return (error as { message: string }).message;
  }
  return fallback;
}
