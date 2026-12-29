import { describe, expect, it } from "vitest";
import { validateGradingRule } from "@/lib/grading-rules";
import { getTodayTashkent } from "@/lib/date";
import { ROLES } from "@/config/app";

// 2026-12-29 is a Tuesday (ISO weekday 2)
const TUESDAY_NOON_UZ = new Date("2026-12-29T07:00:00.000Z"); // 12:00 Asia/Tashkent

describe("Teacher baholash qoidalari", () => {
  it("Asia/Tashkent timezone bo'yicha sanani to'g'ri aniqlaydi (UTC+5)", () => {
    // 2026-12-28 20:30 UTC -> 2026-12-29 01:30 Asia/Tashkent
    const utcLateEvening = new Date("2026-12-28T20:30:00.000Z");
    expect(getTodayTashkent(utcLateEvening)).toBe("2026-12-29");
  });

  it("o'qituvchi o'z guruhini dars kuni va bugungi sanada baholay oladi", () => {
    const res = validateGradingRule({
      actorId: "teacher-1",
      actorRole: ROLES.TEACHER,
      groupTeacherId: "teacher-1",
      groupLessonDays: "2,4,6", // Se, Pa, Sh
      date: "2026-12-29",
      category: "hulq",
      value: 10,
      now: TUESDAY_NOON_UZ,
    });
    expect(res).toEqual({ ok: true });
  });

  it("o'qituvchi boshqa o'qituvchining guruhini baholay olmaydi", () => {
    const res = validateGradingRule({
      actorId: "teacher-1",
      actorRole: ROLES.TEACHER,
      groupTeacherId: "teacher-2",
      groupLessonDays: "2,4,6",
      date: "2026-12-29",
      category: "hulq",
      value: 10,
      now: TUESDAY_NOON_UZ,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(403);
  });

  it("o'qituvchi o'tmishdagi yoki kelajakdagi sanani baholay olmaydi", () => {
    const past = validateGradingRule({
      actorId: "teacher-1",
      actorRole: ROLES.TEACHER,
      groupTeacherId: "teacher-1",
      groupLessonDays: "1,2,3,4,5,6,7",
      date: "2026-12-28",
      category: "qatnashdi",
      value: 25,
      now: TUESDAY_NOON_UZ,
    });
    expect(past.ok).toBe(false);
    if (!past.ok) expect(past.status).toBe(403);

    const future = validateGradingRule({
      actorId: "teacher-1",
      actorRole: ROLES.TEACHER,
      groupTeacherId: "teacher-1",
      groupLessonDays: "1,2,3,4,5,6,7",
      date: "2026-12-30",
      category: "qatnashdi",
      value: 25,
      now: TUESDAY_NOON_UZ,
    });
    expect(future.ok).toBe(false);
    if (!future.ok) expect(future.status).toBe(403);
  });

  it("dars kuni bo'lmaganda o'qituvchiga baholash taqiqlanadi", () => {
    // 2026-12-29 = Seshanba (2), guruh esa Du/Ch/Ju (1,3,5)
    const res = validateGradingRule({
      actorId: "teacher-1",
      actorRole: ROLES.TEACHER,
      groupTeacherId: "teacher-1",
      groupLessonDays: "1,3,5",
      date: "2026-12-29",
      category: "qatnashdi",
      value: 25,
      now: TUESDAY_NOON_UZ,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(403);
      expect(res.error).toContain("dars kuni emas");
    }
  });

  it("o'quvchi (STUDENT) umuman baholay olmaydi", () => {
    const res = validateGradingRule({
      actorId: "student-1",
      actorRole: ROLES.STUDENT,
      groupTeacherId: "teacher-1",
      groupLessonDays: "2,4,6",
      date: "2026-12-29",
      category: "hulq",
      value: 10,
      now: TUESDAY_NOON_UZ,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(403);
  });

  it("faqat config dagi kategoriya va ruxsat etilgan qiymatlarni qabul qiladi", () => {
    const badCat = validateGradingRule({
      actorId: "teacher-1",
      actorRole: ROLES.TEACHER,
      groupTeacherId: "teacher-1",
      groupLessonDays: "2,4,6",
      date: "2026-12-29",
      category: "bonus_secret",
      value: 100,
      now: TUESDAY_NOON_UZ,
    });
    expect(badCat.ok).toBe(false);
    if (!badCat.ok) expect(badCat.status).toBe(400);

    // Button kategoriya faqat 0 yoki max (10)
    const badBtnVal = validateGradingRule({
      actorId: "teacher-1",
      actorRole: ROLES.TEACHER,
      groupTeacherId: "teacher-1",
      groupLessonDays: "2,4,6",
      date: "2026-12-29",
      category: "hulq",
      value: 5,
      now: TUESDAY_NOON_UZ,
    });
    expect(badBtnVal.ok).toBe(false);
    if (!badBtnVal.ok) expect(badBtnVal.status).toBe(400);

    // Input kategoriya: Imtihon 0..500
    const badInputVal = validateGradingRule({
      actorId: "teacher-1",
      actorRole: ROLES.TEACHER,
      groupTeacherId: "teacher-1",
      groupLessonDays: "2,4,6",
      date: "2026-12-29",
      category: "imtihon",
      value: 501,
      now: TUESDAY_NOON_UZ,
    });
    expect(badInputVal.ok).toBe(false);
    if (!badInputVal.ok) expect(badInputVal.status).toBe(400);

    // Input kategoriya: Vazifa 0..100 butun son
    const floatVal = validateGradingRule({
      actorId: "teacher-1",
      actorRole: ROLES.TEACHER,
      groupTeacherId: "teacher-1",
      groupLessonDays: "2,4,6",
      date: "2026-12-29",
      category: "vazifa",
      value: 50.5,
      now: TUESDAY_NOON_UZ,
    });
    expect(floatVal.ok).toBe(false);
    if (!floatVal.ok) expect(floatVal.status).toBe(400);
  });

  it("Admin/Owner istalgan sana va dars kuni bo'lmagan kunda ham baholay oladi", () => {
    const res = validateGradingRule({
      actorId: "admin-1",
      actorRole: ROLES.ADMIN,
      groupTeacherId: "teacher-1",
      groupLessonDays: "1,3,5",
      date: "2026-12-20",
      category: "imtihon",
      value: 450,
      now: TUESDAY_NOON_UZ,
    });
    expect(res).toEqual({ ok: true });
  });
});
