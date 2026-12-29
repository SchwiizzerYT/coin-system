import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/config/app";
import { requireRole } from "@/lib/auth";
import { formatLessonDaysShort, parseLessonDays, serializeLessonDays } from "@/lib/date";

const updateGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Guruh nomi kamida 2 ta belgi bo'lishi kerak")
    .max(80)
    .optional(),
  teacherId: z.string().trim().nullable().optional(),
  lessonDays: z
    .array(z.number().int().min(1).max(7))
    .min(1, "Kamida bitta dars kunini tanlang")
    .optional(),
  studentIds: z.array(z.string()).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { error } = await requireRole([ROLES.OWNER, ROLES.ADMIN]);
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.group.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Guruh topilmadi" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "So'rov ma'lumotlari noto'g'ri" },
      { status: 400 },
    );
  }

  const parsed = updateGroupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ma'lumotlar noto'g'ri" },
      { status: 400 },
    );
  }

  const { name, teacherId, lessonDays, studentIds } = parsed.data;

  if (name && name !== existing.name) {
    const duplicate = await prisma.group.findUnique({ where: { name } });
    if (duplicate) {
      return NextResponse.json(
        { error: "Bunday nomli guruh allaqachon mavjud" },
        { status: 409 },
      );
    }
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

  const updated = await prisma.$transaction(async (tx) => {
    if (studentIds !== undefined) {
      const uniqueIds = Array.from(new Set(studentIds));
      await tx.groupStudent.deleteMany({ where: { groupId: id } });
      if (uniqueIds.length > 0) {
        await tx.groupStudent.createMany({
          data: uniqueIds.map((studentId) => ({ groupId: id, studentId })),
        });
      }
    }

    return tx.group.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(teacherId !== undefined ? { teacherId: teacherId || null } : {}),
        ...(lessonDays !== undefined
          ? { lessonDays: serializeLessonDays(lessonDays) }
          : {}),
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
  });

  return NextResponse.json({
    group: {
      id: updated.id,
      name: updated.name,
      lessonDays: parseLessonDays(updated.lessonDays),
      lessonDaysLabel: formatLessonDaysShort(updated.lessonDays),
      teacher: updated.teacher,
      teacherId: updated.teacherId,
      studentCount: updated.students.length,
      students: updated.students.map((s) => s.student),
    },
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { error } = await requireRole([ROLES.OWNER, ROLES.ADMIN]);
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.group.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Guruh topilmadi" }, { status: 404 });
  }

  await prisma.group.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
