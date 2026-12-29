import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/config/app";
import { requireRole } from "@/lib/auth";
import {
  formatLessonDaysFull,
  getTodayTashkent,
  getWeekdayNameForDate,
  isLessonDay,
  isValidDateString,
  parseLessonDays,
} from "@/lib/date";
import { validateGradingRule } from "@/lib/grading-rules";

const upsertScoreSchema = z.object({
  groupId: z.string().min(1),
  studentId: z.string().min(1),
  date: z.string().min(1),
  category: z.string().min(1),
  value: z.number().int(),
});

export async function GET(request: Request) {
  const { user, error } = await requireRole([
    ROLES.OWNER,
    ROLES.ADMIN,
    ROLES.TEACHER,
  ]);
  if (error) return error;

  const url = new URL(request.url);
  const groupId = url.searchParams.get("groupId");
  const today = getTodayTashkent();
  const date = url.searchParams.get("date") || today;

  if (!groupId) {
    return NextResponse.json(
      { error: "Guruh tanlanmagan" },
      { status: 400 },
    );
  }

  if (!isValidDateString(date)) {
    return NextResponse.json(
      { error: "Sana formati noto'g'ri" },
      { status: 400 },
    );
  }

  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: {
      teacher: { select: { id: true, fullName: true, login: true } },
      students: {
        include: {
          student: { select: { id: true, fullName: true, login: true } },
        },
        orderBy: { student: { fullName: "asc" } },
      },
    },
  });

  if (!group) {
    return NextResponse.json({ error: "Guruh topilmadi" }, { status: 404 });
  }

  // Teacher faqat o'z guruhini ko'rishi mumkin
  if (user.role === ROLES.TEACHER && group.teacherId !== user.id) {
    return NextResponse.json(
      { error: "Siz faqat o'zingizga biriktirilgan guruhni ko'ra olasiz" },
      { status: 403 },
    );
  }

  const lessonDayOk = isLessonDay(date, group.lessonDays);
  const isToday = date === today;
  const weekdayName = getWeekdayNameForDate(date);
  const lessonDaysText = formatLessonDaysFull(group.lessonDays);

  let canEdit = true;
  let lockReason: string | null = null;

  if (user.role === ROLES.TEACHER) {
    if (!isToday) {
      canEdit = false;
      lockReason = `O'qituvchi faqat bugungi sanani (${today}) baholay oladi.`;
    } else if (!lessonDayOk) {
      canEdit = false;
      lockReason = `Bugun (${weekdayName}) ushbu guruhning dars kuni emas. Dars kunlari: ${lessonDaysText}.`;
    }
  } else {
    // Owner/Admin dars kuni bo'lmasa ogohlantirish ko'radi, lekin zarurat bo'lsa baholay oladi
    if (!lessonDayOk) {
      lockReason = `${weekdayName} ushbu guruhning odatdagi dars kuni emas (dars kunlari: ${lessonDaysText}). Admin sifatida baholash ruxsat etilgan.`;
    }
  }

  const studentIds = group.students.map((s) => s.studentId);

  const [dayRecords, totalScoreGroups, totalAdjGroups] = await Promise.all([
    studentIds.length > 0
      ? prisma.scoreRecord.findMany({
          where: {
            studentId: { in: studentIds },
            date,
          },
          select: {
            studentId: true,
            category: true,
            value: true,
          },
        })
      : Promise.resolve([]),
    studentIds.length > 0
      ? prisma.scoreRecord.groupBy({
          by: ["studentId"],
          where: { studentId: { in: studentIds } },
          _sum: { value: true },
        })
      : Promise.resolve([]),
    studentIds.length > 0
      ? prisma.coinAdjustment.groupBy({
          by: ["studentId"],
          where: { studentId: { in: studentIds }, revertedAt: null },
          _sum: { amount: true },
        })
      : Promise.resolve([]),
  ]);

  const scoresByStudent = new Map<string, Record<string, number>>();
  for (const r of dayRecords) {
    const existing = scoresByStudent.get(r.studentId) ?? {};
    existing[r.category] = r.value;
    scoresByStudent.set(r.studentId, existing);
  }

  const scoreSumMap = new Map(
    totalScoreGroups.map((s) => [s.studentId, s._sum.value ?? 0]),
  );
  const adjSumMap = new Map(
    totalAdjGroups.map((a) => [a.studentId, a._sum.amount ?? 0]),
  );

  const students = group.students.map(({ student }) => {
    const scores = scoresByStudent.get(student.id) ?? {};
    const dayTotal = Object.values(scores).reduce((sum, v) => sum + v, 0);
    const totalBalance =
      (scoreSumMap.get(student.id) ?? 0) + (adjSumMap.get(student.id) ?? 0);
    return {
      id: student.id,
      fullName: student.fullName,
      login: student.login,
      scores,
      dayTotal,
      totalBalance,
    };
  });

  return NextResponse.json({
    group: {
      id: group.id,
      name: group.name,
      lessonDays: parseLessonDays(group.lessonDays),
      lessonDaysFull: lessonDaysText,
      teacher: group.teacher,
    },
    date,
    today,
    weekdayName,
    isLessonDay: lessonDayOk,
    isToday,
    canEdit,
    lockReason,
    students,
  });
}

export async function PUT(request: Request) {
  const { user, error } = await requireRole([
    ROLES.OWNER,
    ROLES.ADMIN,
    ROLES.TEACHER,
  ]);
  if (error) return error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "So'rov ma'lumotlari noto'g'ri" },
      { status: 400 },
    );
  }

  const parsed = upsertScoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Baholash ma'lumotlari noto'g'ri" },
      { status: 400 },
    );
  }

  const { groupId, studentId, date, category, value } = parsed.data;

  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: { id: true, teacherId: true, lessonDays: true },
  });

  if (!group) {
    return NextResponse.json({ error: "Guruh topilmadi" }, { status: 404 });
  }

  // Server tomonida barcha teacher va kategoriya qoidalarini tekshirish
  const validation = validateGradingRule({
    actorId: user.id,
    actorRole: user.role,
    groupTeacherId: group.teacherId,
    groupLessonDays: group.lessonDays,
    date,
    category,
    value,
  });

  if (!validation.ok) {
    return NextResponse.json(
      { error: validation.error },
      { status: validation.status },
    );
  }

  // O'quvchi shu guruhda ekanligini tekshirish
  const membership = await prisma.groupStudent.findUnique({
    where: {
      groupId_studentId: { groupId, studentId },
    },
  });

  if (!membership) {
    return NextResponse.json(
      { error: "Bu o'quvchi tanlangan guruhga biriktirilmagan" },
      { status: 400 },
    );
  }

  // Upsert: bitta student + sana + kategoriya uchun bitta yozuv (coin ikki marta qo'shilmaydi)
  const record = await prisma.scoreRecord.upsert({
    where: {
      studentId_date_category: { studentId, date, category },
    },
    create: {
      studentId,
      groupId,
      date,
      category,
      value,
      updatedById: user.id,
    },
    update: {
      value,
      groupId,
      updatedById: user.id,
    },
    select: {
      studentId: true,
      date: true,
      category: true,
      value: true,
    },
  });

  const [dayAgg, totalScoreAgg, totalAdjAgg] = await Promise.all([
    prisma.scoreRecord.aggregate({
      where: { studentId, date },
      _sum: { value: true },
    }),
    prisma.scoreRecord.aggregate({
      where: { studentId },
      _sum: { value: true },
    }),
    prisma.coinAdjustment.aggregate({
      where: { studentId, revertedAt: null },
      _sum: { amount: true },
    }),
  ]);

  return NextResponse.json({
    record,
    dayTotal: dayAgg._sum.value ?? 0,
    totalBalance:
      (totalScoreAgg._sum.value ?? 0) + (totalAdjAgg._sum.amount ?? 0),
  });
}
