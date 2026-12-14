import { asc, eq, gte, ne, and } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { requireClinicianApiAuth } from '@/lib/auth/clinician-session';
import { getDb } from '@/lib/db/client';
import { appointmentRequests, practiceLocations, specialties } from '@/lib/db/schema';
import { getServerEnv } from '@/lib/env';
import { resolveLocalized } from '@/lib/i18n/localize';
import { getBakuIsoDate } from '@/lib/scheduling/clinic-dates';
import {
  buildClinicianCalendarFeedIcs,
  verifyClinicianCalendarFeedToken,
} from '@/modules/calendar/google-calendar';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  const env = getServerEnv();
  const url = new URL(request.url);
  const token = url.searchParams.get('token') ?? '';

  let authorized = false;
  if (token.length > 0 && verifyClinicianCalendarFeedToken(token, env.CLINIC_HMAC_SECRET)) {
    authorized = true;
  } else {
    const auth = await requireClinicianApiAuth(request);
    if (auth.ok) {
      authorized = true;
    }
  }

  if (!authorized) {
    return NextResponse.json(
      { ok: false, code: 'UNAUTHORIZED' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const db = getDb();
    const minDate = getBakuIsoDate(new Date(), -30);

    const rows = await db
      .select({
        referenceCode: appointmentRequests.referenceCode,
        status: appointmentRequests.status,
        consultationType: appointmentRequests.consultationType,
        preferredDate: appointmentRequests.preferredDate,
        preferredTimeWindow: appointmentRequests.preferredTimeWindow,
        locationName: practiceLocations.name,
        city: practiceLocations.city,
        specialtyTitle: specialties.title,
      })
      .from(appointmentRequests)
      .innerJoin(practiceLocations, eq(appointmentRequests.locationId, practiceLocations.id))
      .leftJoin(specialties, eq(appointmentRequests.specialtyId, specialties.id))
      .where(
        and(
          gte(appointmentRequests.preferredDate, minDate),
          ne(appointmentRequests.status, 'cancelled'),
          ne(appointmentRequests.status, 'no_show')
        )
      )
      .orderBy(asc(appointmentRequests.preferredDate));

    const ics = buildClinicianCalendarFeedIcs(
      rows.map((row) => ({
        referenceCode: row.referenceCode,
        status: row.status,
        consultationType: row.consultationType,
        preferredDate: row.preferredDate,
        preferredTimeWindow: row.preferredTimeWindow,
        locationName: resolveLocalized(row.locationName, 'az'),
        city: resolveLocalized(row.city, 'az'),
        specialtyTitle: row.specialtyTitle ? resolveLocalized(row.specialtyTitle, 'az') : null,
      }))
    );

    return new NextResponse(ics, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'inline; filename="dr-parviz-schedule.ics"',
        'Cache-Control': 'private, max-age=300',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  } catch (error) {
    console.error('Failed to build clinician calendar feed:', error);
    return NextResponse.json(
      { ok: false, code: 'INTERNAL_ERROR' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
