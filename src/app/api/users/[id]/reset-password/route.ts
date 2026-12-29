import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/config/app";
import { deleteUserSessions, requireRole } from "@/lib/auth";
import { generateRandomPassword, hashPassword } from "@/lib/password";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { user, error } = await requireRole([ROLES.OWNER, ROLES.ADMIN]);
  if (error) return error;

  const { id } = await context.params;
  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, login: true, fullName: true, role: true },
  });

  if (!target) {
    return NextResponse.json(
      { error: "Foydalanuvchi topilmadi" },
      { status: 404 },
    );
  }

  if (target.role === ROLES.OWNER) {
    return NextResponse.json(
      { error: "Tizim egasi parolini bu yerdan tiklab bo'lmaydi" },
      { status: 403 },
    );
  }

  if (target.role === ROLES.ADMIN && user.role !== ROLES.OWNER) {
    return NextResponse.json(
      { error: "Admin parolini tiklash faqat tizim egasiga ruxsat etilgan" },
      { status: 403 },
    );
  }

  if (
    target.role !== ROLES.STUDENT &&
    target.role !== ROLES.TEACHER &&
    !(target.role === ROLES.ADMIN && user.role === ROLES.OWNER)
  ) {
    return NextResponse.json(
      { error: "Bu foydalanuvchi parolini tiklab bo'lmaydi" },
      { status: 403 },
    );
  }

  const temporaryPassword = generateRandomPassword(12);
  const passwordHash = await hashPassword(temporaryPassword);

  await prisma.user.update({
    where: { id: target.id },
    data: { passwordHash },
  });

  await deleteUserSessions(target.id);

  return NextResponse.json({
    user: {
      id: target.id,
      login: target.login,
      fullName: target.fullName,
      role: target.role,
    },
    temporaryPassword,
  });
}
