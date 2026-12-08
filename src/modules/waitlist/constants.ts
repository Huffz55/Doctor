export const WAITLIST_CITIES = ['lenkeran', 'seki', 'gence', 'salyan'] as const;
export type WaitlistCitySlug = (typeof WAITLIST_CITIES)[number];

export const WAITLIST_CITY_LABELS: Record<WaitlistCitySlug, string> = {
  lenkeran: 'Lənkəran',
  seki: 'Şəki',
  gence: 'Gəncə',
  salyan: 'Salyan',
};

export const WAITLIST_STATUSES = ['waiting', 'notified', 'booked'] as const;
export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number];
