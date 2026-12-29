import { ROLES, type Role } from "@/config/app";
import { getCategoryByKey, isValidCategoryValue } from "@/config/categories";
import {
  formatLessonDaysFull,
  getTodayTashkent,
  getWeekdayNameForDate,
  isLessonDay,
  isValidDateString,
} from "@/lib/date";

export interface GradingValidationInput {
  actorId: string;
  actorRole: Role;
  groupTeacherId: string | null;
  groupLessonDays: string;
  date: string;
  category: string;
  value: number;
  now?: Date;
}

export type GradingValidationResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

/**
 * Baholash qoidalarini server tomonida tekshiradi.
 * Teacher uchun:
 *  - faqat o'ziga biriktirilgan guruh
 *  - faqat bugungi sana (Asia/Tashkent)
 *  - faqat guruhning dars kuni
 * Barcha rollar uchun:
 *  - OWNER, ADMIN, TEACHER dan boshqa rol baholay olmaydi
 *  - faqat config dagi kategoriya va ruxsat etilgan qiymatlar
 */
export function validateGradingRule(
  input: GradingValidationInput,
): GradingValidationResult {
  const {
    actorId,
    actorRole,
    groupTeacherId,
    groupLessonDays,
    date,
    category,
    value,
    now,
  } = input;

  if (
    actorRole !== ROLES.OWNER &&
    actorRole !== ROLES.ADMIN &&
    actorRole !== ROLES.TEACHER
  ) {
    return {
      ok: false,
      status: 403,
      error: "Baholash uchun sizda ruxsat yo'q",
    };
  }

  if (!isValidDateString(date)) {
    return {
      ok: false,
      status: 400,
      error: "Sana formati noto'g'ri (YYYY-MM-DD bo'lishi kerak)",
    };
  }

  const cat = getCategoryByKey(category);
  if (!cat) {
    return {
      ok: false,
      status: 400,
      error: "Bunday baholash kategoriyasi mavjud emas",
    };
  }

  if (!isValidCategoryValue(category, value)) {
    const allowedText =
      cat.type === "button"
        ? `0 yoki ${cat.max}`
        : `${cat.min} dan ${cat.max} gacha butun son`;
    return {
      ok: false,
      status: 400,
      error: `"${cat.label}" uchun ruxsat etilgan qiymat: ${allowedText}`,
    };
  }

  if (actorRole === ROLES.TEACHER) {
    if (!groupTeacherId || groupTeacherId !== actorId) {
      return {
        ok: false,
        status: 403,
        error: "Siz faqat o'zingizga biriktirilgan guruhni baholay olasiz",
      };
    }

    const today = getTodayTashkent(now);
    if (date !== today) {
      return {
        ok: false,
        status: 403,
        error: `O'qituvchi faqat bugungi sanani (${today}) baholay oladi`,
      };
    }

    if (!isLessonDay(date, groupLessonDays)) {
      const weekdayName = getWeekdayNameForDate(date);
      const lessonDaysText = formatLessonDaysFull(groupLessonDays);
      return {
        ok: false,
        status: 403,
        error: `Bugun (${weekdayName}) ushbu guruhning dars kuni emas. Dars kunlari: ${lessonDaysText}`,
      };
    }
  }

  return { ok: true };
}
