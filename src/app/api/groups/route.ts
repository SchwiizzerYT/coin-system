import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/config/app";
import { requireRole, requireUser } from "@/lib/auth";
import { formatLessonDaysShort, parseLessonDays, serializeLessonDays } from "@/lib/date";

const groupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Guruh nomi kamida 2 ta belgi bo'lishi kerak")
    .max(80),
  teacherId: z.string().trim().nullable().optional(),
  lessonDays: z
    .array(z.number().int().min(1).max(7))
    .min(1, "Kamida bitta dars kunini tanlang"),
  studentIds: z.array(z.string()).optional(),
});

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  let where: Record<string, unknown> = {};
  if (user.role === ROLES.TEACHER) {
    where = { teacherId: user.id };
  } else if (user.role === ROLES.STUDENT) {
    where = { students: { some: { studentId: user.id } } };
  }

  const groups = await prisma.group.findMany({
    where,
    include: {
      teacher: { select: { id: true, login: true, fullName: true } },
      students: {
        include: {
          student: { select: { id: true, login: true, fullName: true } },
        },
      },
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({
    groups: groups.map((g) => ({
      id: g.id,
      name: g.name,
      lessonDays: parseLessonDays(g.lessonDays),
      lessonDaysString: g.lessonDays,
      lessonDaysLabel: formatLessonDaysShort(g.lessonDays),
      teacher: g.teacher,
      teacherId: g.teacherId,
      studentCount: g.students.length,
      students: g.students.map((s) => s.student),
    })),
  });
}

export async function POST(request: Request) {
  const { error } = await requireRole([ROLES.OWNER, ROLES.ADMIN]);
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

  const parsed = groupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Guruh ma'lumotlari noto'g'ri" },
      { status: 400 },
    );
  }

  const { name, teacherId, lessonDays, studentIds } = parsed.data;

  const existing = await prisma.group.findUnique({ where: { name } });
  if (existing) {
    return NextResponse.json(
      { error: "Bunday nomli guruh allaqachon mavjud" },
      { status: 409 },
    );
  }

  if (teacherId) {
    const teacher = await prisma.user.findUnique({
      where: { id: teacherId },
      select: { role: true },
    });
    if (!teacher || teacher.role !== ROLES.TEACHER) {
      return NextResponse.json(
        { error: "Tanlangan foydalanuvchi o'qituvchi emas" },
        { status: 400 },
      );
    }
  }

  const uniqueStudentIds = Array.from(new Set(studentIds ?? []));
  if (uniqueStudentIds.length > 0) {
    const validStudents = await prisma.user.count({
      where: { id: { in: uniqueStudentIds }, role: ROLES.STUDENT },
    });
    if (validStudents !== uniqueStudentIds.length) {
      return NextResponse.json(
        { error: "Tanlangan o'quvchilar ro'yxatida noto'g'ri ID bor" },
        { status: 400 },
      );
    }
  }

  const created = await prisma.group.create({
    data: {
      name,
      teacherId: teacherId || null,
      lessonDays: serializeLessonDays(lessonDays),
      students: {
        create: uniqueStudentIds.map((studentId) => ({ studentId })),
      },
    },
    include: {
      teacher: { select: { id: true, login: true, fullName: true } },
      students: {
        include: {
          student: { select: { id: true, login: true, fullName: true } },
        },
      },
    },
  });

  return NextResponse.json(
    {
      group: {
        id: created.id,
        name: created.name,
        lessonDays: parseLessonDays(created.lessonDays),
        lessonDaysLabel: formatLessonDaysShort(created.lessonDays),
        teacher: created.teacher,
        teacherId: created.teacherId,
        studentCount: created.students.length,
        students: created.students.map((s) => s.student),
      },
    },
    { status: 201 },
  );
}
