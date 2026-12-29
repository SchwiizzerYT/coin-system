import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/config/app";
import { requireRole } from "@/lib/auth";

const revertSchema = z.object({
  revertReason: z.string().trim().max(250).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { user, error } = await requireRole([ROLES.OWNER, ROLES.ADMIN]);
  if (error) return error;

  const { id } = await context.params;
  let revertReason = "Admin tomonidan bekor qilindi";
  try {
    const body = await request.json();
    const parsed = revertSchema.safeParse(body);
    if (parsed.success && parsed.data.revertReason) {
      revertReason = parsed.data.revertReason;
    }
  } catch {
    // Bo'sh body ham qabul qilinadi
  }

  const existing = await prisma.coinAdjustment.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Yozuv topilmadi" }, { status: 404 });
  }

  if (existing.revertedAt) {
    return NextResponse.json(
      { error: "Bu yozuv allaqachon bekor qilingan" },
      { status: 400 },
    );
  }

  const updated = await prisma.coinAdjustment.update({
    where: { id },
    data: {
      revertedAt: new Date(),
      revertedById: user.id,
      revertReason,
    },
    include: {
      student: { select: { id: true, login: true, fullName: true } },
      createdBy: { select: { id: true, login: true, fullName: true, role: true } },
      revertedBy: { select: { id: true, login: true, fullName: true, role: true } },
    },
  });

  return NextResponse.json({ adjustment: updated });
}
