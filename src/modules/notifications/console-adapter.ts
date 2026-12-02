import type {
  AppointmentCreatedNotificationEvent,
  IntakeSubmittedNotificationEvent,
  NotificationAdapter,
} from './types';

export class ConsoleAuditNotificationAdapter implements NotificationAdapter {
  async notifyNewAppointmentRequest(event: AppointmentCreatedNotificationEvent): Promise<void> {
    console.info(
      JSON.stringify({
        event: 'clinic.appointment_request.created',
        timestamp: new Date().toISOString(),
        referenceCode: event.referenceCode,
        consultationType: event.consultationType,
        locationSlug: event.locationSlug,
        preferredDate: event.preferredDate,
        preferredTimeWindow: event.preferredTimeWindow,
        locale: event.locale,
      })
    );
  }

  async notifyNewIntakeSubmission(event: IntakeSubmittedNotificationEvent): Promise<void> {
    console.info(
      JSON.stringify({
        event: 'clinic.intake.submitted',
        timestamp: new Date().toISOString(),
        intakeId: event.intakeId,
        linkedReferenceCode: event.linkedReferenceCode,
        specialtySlug: event.specialtySlug,
        source: event.source,
        locale: event.locale,
      })
    );
  }
}
