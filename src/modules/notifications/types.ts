import type { Locale } from '@/lib/db/types';

export interface AppointmentCreatedNotificationEvent {
  referenceCode: string;
  consultationType: 'in_clinic' | 'regional' | 'online';
  locationSlug: string;
  preferredDate: string;
  preferredTimeWindow: 'morning' | 'midday' | 'afternoon' | 'any';
  locale: Locale;
}

export interface IntakeSubmittedNotificationEvent {
  intakeId: string;
  linkedReferenceCode: string | null;
  specialtySlug: string;
  source: 'post_booking' | 'standalone';
  locale: Locale;
}

/**
 * Outbound clinic notification seam (Phase 1 stub -> Phase 2 Email/SMS adapters).
 * Strictly PII-minimal by contract: patient names, phone numbers, and clinical answers
 * are never passed through this seam.
 */
export interface NotificationAdapter {
  notifyNewAppointmentRequest(event: AppointmentCreatedNotificationEvent): Promise<void>;
  notifyNewIntakeSubmission(event: IntakeSubmittedNotificationEvent): Promise<void>;
}
