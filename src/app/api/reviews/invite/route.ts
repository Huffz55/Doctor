import { NextResponse } from 'next/server';
import type { Locale } from '@/lib/db/types';
import { extractClientIp } from '@/lib/security/origin-check';
import { ReviewInviteError, validateReviewInviteCode } from '@/modules/reviews/invites';

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const rawLocale = url.searchParams.get('locale');
  const locale: Locale = rawLocale === 'ru' || rawLocale === 'en' ? rawLocale : 'az';

  try {
    const data = await validateReviewInviteCode(code, extractClientIp(request), locale);
    return NextResponse.json(
      { ok: true, data },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    if (error instanceof ReviewInviteError) {
      const headers: Record<string, string> = { 'Cache-Control': 'no-store' };
      if (error.retryAfterSeconds) {
        headers['Retry-After'] = String(error.retryAfterSeconds);
      }
      return NextResponse.json(
        { ok: false, code: error.code, message: error.message },
        { status: error.statusCode, headers }
      );
    }
    console.error('Unhandled error in GET /api/reviews/invite:', error);
    return NextResponse.json(
      { ok: false, code: 'INTERNAL_ERROR' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
