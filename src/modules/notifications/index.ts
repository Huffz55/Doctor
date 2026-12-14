import { ConsoleAuditNotificationAdapter } from './console-adapter';
import type { NotificationAdapter } from './types';

export * from './types';
export { ConsoleAuditNotificationAdapter };
export * from './whatsapp-adapter';

let defaultAdapter: NotificationAdapter | null = null;

export function getNotificationAdapter(): NotificationAdapter {
  if (!defaultAdapter) {
    defaultAdapter = new ConsoleAuditNotificationAdapter();
  }
  return defaultAdapter;
}
