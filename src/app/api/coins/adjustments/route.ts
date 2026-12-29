import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/config/app";
import { requireRole, requireUser } from "@/lib/auth";

const createAdjustmentSchema = z.object({
  studentId: z.string().min(1, "O'quvchini tanlang"),
  amount: z
    .number()
    .int("Miqdor butun son bo'lishi kerak")
    .positive("Miqdor musbat butun son bo'lishi kerak")
    .max(100000, "Bir martalik miqdor juda katta"),
  reason: z
    .string()
    .trim()
    .min(2, "Sabab kamida 2 ta belgi bo'lishi kerak")
    .max(300, "Sabab 300 ta belgidan oshmasligi kerak"),
});

export async function GET(request: Request) {
  const { user, error } = await requireUser();
  if (error) return error;

  const url = new URL(request.url);
  const studentId = url.searchParams.get("studentId");

  const where: Record<string, unknown> = {};
  if (user.role === ROLES.STUDENT) {
    where.studentId = user.id;
  } else if (user.role === ROLES.TEACHER) {
    return NextResponse.json(
      { error: "Bu ro'yxatga ruxsat yo'q" },
      { status: 403 },
    );
  } else if (studentId) {
    where.studentId = studentId;
  }

  const adjustments = await prisma.coinAdjustment.findMany({
    where,
    include: {
      student: { select: { id: true, login: true, fullName: true } },
      createdBy: { select: { id: true, login: true, fullName: true, role: true } },
      revertedBy: { select: { id: true, login: true, fullName: true, role: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ adjustments });
}

export async function POST(request: Request) {
  const { user, error } = await requireRole([ROLES.OWNER, ROLES.ADMIN]);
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

  const parsed = createAdjustmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ma'lumotlar noto'g'ri" },
      { status: 400 },
    );
  }

  const { studentId, amount, reason } = parsed.data;

  const student = await prisma.user.findUnique({
    where: { id: studentId },
    select: { id: true, role: true },
  });

  if (!student || student.role !== ROLES.STUDENT) {
    return NextResponse.json(
      { error: "O'quvchi topilmadi" },
      { status: 404 },
    );
  }

  const adjustment = await prisma.coinAdjustment.create({
    data: {
      studentId,
      amount,
      reason,
      createdById: user.id,
    },
    include: {
      student: { select: { id: true, login: true, fullName: true } },
      createdBy: { select: { id: true, login: true, fullName: true, role: true } },
    },
  });

  return NextResponse.json({ adjustment }, { status: 201 });
}
