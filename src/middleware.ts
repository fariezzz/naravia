import { NextRequest, NextResponse } from 'next/server';

// Edge middleware cek keberadaan cookie sesi; validasi penuh dilakukan di API
const SESSION_COOKIE = 'naravia_session';
// Beranda publik untuk tamu; berubah ke dashboard setelah masuk
const PUBLIC_PAGES = ['/', '/login', '/register'];
// Aset publik & /uploads/ (otorisasi per file ditangani route /uploads)
const PUBLIC_ASSET_PREFIXES = ['/landing/', '/uploads/'];

// Rute baca publik (mutasi POST/PUT/DELETE tetap divalidasi requireUser di handler)
function isPublicBrowsePath(pathname: string): boolean {
  if (pathname === '/jelajah') return true;
  if (pathname === '/api/characters/public') return true;
  if (pathname === '/api/stories/public') return true;

  // /characters/<id> dan /api/characters/<id>
  const CHAR_NON_ID = ['new', 'public', 'visited'];
  const charDetail = pathname.match(/^(?:\/api)?\/characters\/([^/]+)$/);
  if (charDetail && !CHAR_NON_ID.includes(charDetail[1])) return true;

  // Detail & ekspor cerita (handler memvalidasi visibility=public)
  const STORY_NON_ID = ['new', 'public', 'brainstorm'];
  const storyDetail = pathname.match(/^(?:\/api)?\/stories\/([^/]+)(?:\/export)?$/);
  if (storyDetail && !STORY_NON_ID.includes(storyDetail[1])) return true;

  return false;
}
const PUBLIC_API = ['/api/auth/login', '/api/auth/register', '/api/auth/config', '/api/auth/logout', '/api/health'];
const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function isSameOriginMutation(req: NextRequest, hasSession: boolean): boolean {
  if (!MUTATION_METHODS.has(req.method.toUpperCase())) return true;

  const secFetchSite = (req.headers.get('sec-fetch-site') || '').trim().toLowerCase();
  if (secFetchSite === 'cross-site') return false;

  const expectedHosts = new Set<string>();
  const fwdHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim().toLowerCase();
  const hostHeader = req.headers.get('host')?.trim().toLowerCase();
  const nextHost = req.nextUrl.host?.trim().toLowerCase();
  if (fwdHost) expectedHosts.add(fwdHost);
  if (hostHeader) expectedHosts.add(hostHeader);
  if (nextHost) expectedHosts.add(nextHost);

  const origin = req.headers.get('origin')?.trim();
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return expectedHosts.has(originHost);
    } catch {
      return false;
    }
  }

  const referer = req.headers.get('referer')?.trim();
  if (referer) {
    try {
      const refHost = new URL(referer).host.toLowerCase();
      return expectedHosts.has(refHost);
    } catch {
      return false;
    }
  }

  // Mutasi ber-cookie dari browser wajib menyertakan Origin/Referer same-origin
  if (hasSession && secFetchSite !== 'same-origin') {
    return false;
  }

  return true;
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const hasSession = Boolean(req.cookies.get(SESSION_COOKIE)?.value);

  if (pathname.startsWith('/api/')) {
    if (!isSameOriginMutation(req, hasSession)) {
      return NextResponse.json({ error: 'Permintaan lintas-origin ditolak demi keamanan (CSRF).' }, { status: 403 });
    }
    if (PUBLIC_API.includes(pathname)) return NextResponse.next();
    // Izinkan baca rute publik tanpa sesi (mutasi & privat dicek di handler)
    if (isPublicBrowsePath(pathname)) return NextResponse.next();
    if (!hasSession) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
    }
    return NextResponse.next();
  }

  // Loloskan aset statis publik agar tidak dialihkan ke /login
  if (PUBLIC_ASSET_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next();
  }

  // Katalog dan detail karakter/cerita publik bisa dibuka tanpa akun
  if (isPublicBrowsePath(pathname)) return NextResponse.next();

  const isPublicPage = PUBLIC_PAGES.some((p) => pathname === p || (p !== '/' && pathname.startsWith(`${p}/`)));
  if (isPublicPage) return NextResponse.next();

  if (!hasSession) {
    const loginUrl = new URL('/login', req.url);
    if (pathname !== '/') loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.json|robots.txt).*)'],
};
