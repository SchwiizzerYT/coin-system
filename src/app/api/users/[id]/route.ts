import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/config/app";
import { requireRole } from "@/lib/auth";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { user, error } = await requireRole([ROLES.OWNER, ROLES.ADMIN]);
  if (error) return error;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "ID ko'rsatilmagan" }, { status: 400 });
  }

  if (id === user.id) {
    return NextResponse.json(
      { error: "O'zingizni o'chira olmaysiz" },
      { status: 400 },
    );
  }

  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true },
  });

  if (!target) {
    return NextResponse.json(
      { error: "Foydalanuvchi topilmadi" },
      { status: 404 },
    );
  }

  if (target.role === ROLES.OWNER) {
    return NextResponse.json(
      { error: "Tizim egasini o'chirib bo'lmaydi" },
      { status: 403 },
    );
  }

  if (target.role === ROLES.ADMIN && user.role !== ROLES.OWNER) {
    return NextResponse.json(
      { error: "Adminni o'chirish faqat tizim egasi (Owner) ga ruxsat etilgan" },
      { status: 403 },
    );
  }

  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
