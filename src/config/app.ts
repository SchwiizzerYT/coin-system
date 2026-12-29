export const APP_CONFIG = {
  name: "EduCoin",
  tagline: "O'quv markazi motivatsiya va coin tizimi",
  timezone: "Asia/Tashkent",
  locale: "uz-UZ",
  coinUnit: "coin",
  sessionCookieName: "educoin_session",
  sessionMaxAgeSeconds: 60 * 60 * 24 * 7, // 7 kun
  minPasswordLength: 8,
  rateLimit: {
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000, // 15 daqiqa
    blockMs: 15 * 60 * 1000, // 15 daqiqa
  },
} as const;

export const ROLES = {
  OWNER: "OWNER",
  ADMIN: "ADMIN",
  TEACHER: "TEACHER",
  STUDENT: "STUDENT",
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Egasi",
  ADMIN: "Admin",
  TEACHER: "O'qituvchi",
  STUDENT: "O'quvchi",
};

export const WEEKDAYS = [
  { id: 1, short: "Du", label: "Dushanba" },
  { id: 2, short: "Se", label: "Seshanba" },
  { id: 3, short: "Ch", label: "Chorshanba" },
  { id: 4, short: "Pa", label: "Payshanba" },
  { id: 5, short: "Ju", label: "Juma" },
  { id: 6, short: "Sh", label: "Shanba" },
  { id: 7, short: "Ya", label: "Yakshanba" },
] as const;

export function getWeekdayLabel(id: number): string {
  return WEEKDAYS.find((d) => d.id === id)?.label ?? String(id);
}

export function getWeekdayShort(id: number): string {
  return WEEKDAYS.find((d) => d.id === id)?.short ?? String(id);
}
