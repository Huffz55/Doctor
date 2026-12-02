import { z } from 'zod';
import { normalizeAzPhone } from '@/lib/crypto/blind-index';
import { SUPPORTED_LOCALES } from '@/lib/db/types';

export const CONSULTATION_TYPES = ['in_clinic', 'regional', 'online'] as const;
export type ConsultationType = (typeof CONSULTATION_TYPES)[number];

export const TIME_WINDOWS = ['morning', 'midday', 'afternoon', 'any'] as const;
export type TimeWindow = (typeof TIME_WINDOWS)[number];

export const CreateAppointmentInputSchema = z
  .object({
    patientName: z.string().trim().min(2, 'name_too_short').max(120, 'name_too_long'),
    patientPhone: z
      .string()
      .trim()
      .min(7, 'phone_invalid')
      .max(32, 'phone_invalid')
      .refine(
        (raw) => {
          try {
            normalizeAzPhone(raw);
            return true;
          } catch {
            return false;
          }
        },
        { message: 'phone_invalid' }
      ),
    consultationType: z.enum(CONSULTATION_TYPES),
    locationId: z.uuid('location_invalid'),
    specialtyId: z.uuid('specialty_invalid').nullable().optional(),
    regionalVisitDateId: z.uuid('regional_date_invalid').nullable().optional(),
    preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date_invalid'),
    preferredTimeWindow: z.enum(TIME_WINDOWS),
    locale: z.enum(SUPPORTED_LOCALES).default('az'),
    turnstileToken: z.string().default(''),
  })
  .strict();

export type CreateAppointmentInput = z.infer<typeof CreateAppointmentInputSchema>;
