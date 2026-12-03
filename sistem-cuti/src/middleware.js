import { NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';

const PUBLIC_PATHS = ['/login', '/api/auth/login', '/api/auth/logout'];

export async function middleware(request) {
  const { pathname } = request.nextUrl;
  const method = request.method;

  const token = request.cookies.get('cuti_token')?.value;
  const user = token ? await verifyToken(token) : null;

  if (pathname === '/') {
    return NextResponse.redirect(new URL(user ? '/dashboard' : '/login', request.url));
  }

  // Jangan redirect /login -> /dashboard di middleware agar tidak terjadi infinite loop
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  if (!user) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { error: 'Unauthorized: Sesi tidak valid atau telah berakhir.' },
        { status: 401 }
      );
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  const isApi = pathname.startsWith('/api/');
  let forbidden = false;

  if (pathname.startsWith('/admin') && user.role !== 'admin') {
    forbidden = true;
  }

  if (
    isApi &&
    method !== 'GET' &&
    (pathname.startsWith('/api/users') ||
      pathname.startsWith('/api/divisions') ||
      pathname.startsWith('/api/leave-types')) &&
    user.role !== 'admin'
  ) {
    forbidden = true;
  }

  if (pathname.startsWith('/approvals/leader') && user.role !== 'leader') {
    forbidden = true;
  }

  if (
    (pathname.startsWith('/approvals/hrd') || pathname.startsWith('/api/leaves/bulk-approve')) &&
    user.role !== 'hrd'
  ) {
    forbidden = true;
  }

  if (pathname.startsWith('/leaves/new') && !['user', 'leader'].includes(user.role)) {
    forbidden = true;
  }

  if (forbidden) {
    if (isApi) {
      return NextResponse.json(
        { error: 'Forbidden: Anda tidak memiliki hak akses ke sumber daya ini.' },
        { status: 403 }
      );
    }
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-user-id', String(user.id));
  requestHeaders.set('x-user-role', String(user.role));

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|uploads/).*)'],
};