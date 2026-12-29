import { APP_CONFIG, getWeekdayLabel, getWeekdayShort } from "@/config/app";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Asia/Tashkent timezone bo'yicha berilgan Date (yoki hozir) uchun YYYY-MM-DD qaytaradi.
 */
export function getTodayTashkent(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_CONFIG.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function isValidDateString(dateStr: string): boolean {
  if (!DATE_RE.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * YYYY-MM-DD sanasi uchun ISO hafta kuni: 1 = Dushanba ... 7 = Yakshanba.
 */
export function getIsoWeekdayFromDate(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const jsDay = dt.getUTCDay(); // 0=Yakshanba..6=Shanba
  return jsDay === 0 ? 7 : jsDay;
}

export function parseLessonDays(lessonDays: string): number[] {
  return Array.from(
    new Set(
      lessonDays
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 7),
    ),
  ).sort((a, b) => a - b);
}

export function serializeLessonDays(days: number[]): string {
  return Array.from(new Set(days))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 7)
    .sort((a, b) => a - b)
    .join(",");
}

export function isLessonDay(dateStr: string, lessonDays: string): boolean {
  const days = parseLessonDays(lessonDays);
  const weekday = getIsoWeekdayFromDate(dateStr);
  return days.includes(weekday);
}

export function formatLessonDaysShort(lessonDays: string): string {
  const days = parseLessonDays(lessonDays);
  if (days.length === 0) return "Belgilanmagan";
  return days.map(getWeekdayShort).join(", ");
}

export function formatLessonDaysFull(lessonDays: string): string {
  const days = parseLessonDays(lessonDays);
  if (days.length === 0) return "Belgilanmagan";
  return days.map(getWeekdayLabel).join(", ");
}

export function getWeekdayNameForDate(dateStr: string): string {
  return getWeekdayLabel(getIsoWeekdayFromDate(dateStr));
}

export function formatDateTimeUz(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("uz-UZ", {
    timeZone: APP_CONFIG.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatDateUz(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split("-");
  return `${d}.${m}.${y}`;
}
