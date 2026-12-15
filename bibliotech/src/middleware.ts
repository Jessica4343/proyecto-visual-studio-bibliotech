import { NextResponse, type NextRequest } from 'next/server';

const PROTECTED_PREFIXES = [
  '/catalogo',
  '/dashboard',
  '/libros',
  '/autores',
  '/categorias',
  '/ejemplares',
  '/lectores',
  '/prestamos',
  '/reservas',
  '/multas',
  '/reportes',
  '/auditoria',
  '/configuracion',
  '/mi-cuenta',
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (!isProtected) {
    return NextResponse.next();
  }

  const hasLocalCookie = Boolean(request.cookies.get('bibliotech_session')?.value);
  const hasSupabaseCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith('sb-') && c.name.endsWith('-auth-token'));

  if (!hasLocalCookie && !hasSupabaseCookie) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/catalogo/:path*',
    '/dashboard/:path*',
    '/libros/:path*',
    '/autores/:path*',
    '/categorias/:path*',
    '/ejemplares/:path*',
    '/lectores/:path*',
    '/prestamos/:path*',
    '/reservas/:path*',
    '/multas/:path*',
    '/reportes/:path*',
    '/auditoria/:path*',
    '/configuracion/:path*',
    '/mi-cuenta/:path*',
  ],
};
