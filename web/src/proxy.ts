import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  // Auth is handled client-side via localStorage JWT.
  // Pages check getToken() and redirect to /login themselves.
  return NextResponse.next();
}

export const config = {
  matcher: '/dashboard/:path*',
};
