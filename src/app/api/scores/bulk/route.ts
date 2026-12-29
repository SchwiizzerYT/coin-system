import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/config/app";
import { requireRole } from "@/lib/auth";
import { validateGradingRule } from "@/lib/grading-rules";

const bulkScoreSchema = z.object({
  groupId: z.string().min(1),
  date: z.string().min(1),
  category: z.string().min(1),
  value: z.number().int(),
});

export async function POST(request: Request) {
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

  const parsed = bulkScoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Ommaviy baholash ma'lumotlari noto'g'ri" },
      { status: 400 },
    );
  }

  const { groupId, date, category, value } = parsed.data;

  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: {
      students: { select: { studentId: true } },
    },
  });

  if (!group) {
    return NextResponse.json({ error: "Guruh topilmadi" }, { status: 404 });
  }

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

  const studentIds = group.students.map((s) => s.studentId);
  if (studentIds.length === 0) {
    return NextResponse.json({ ok: true, count: 0 });
  }

  await prisma.$transaction(
    studentIds.map((studentId) =>
      prisma.scoreRecord.upsert({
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
      }),
    ),
  );

  return NextResponse.json({ ok: true, count: studentIds.length });
}
