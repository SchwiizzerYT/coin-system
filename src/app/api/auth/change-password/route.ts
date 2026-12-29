import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { APP_CONFIG } from "@/config/app";
import {
  deleteUserSessions,
  getRawSessionToken,
  requireUser,
} from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Eski parolni kiriting"),
  newPassword: z
    .string()
    .min(
      APP_CONFIG.minPasswordLength,
      `Yangi parol kamida ${APP_CONFIG.minPasswordLength} ta belgidan iborat bo'lishi kerak`,
    )
    .max(200),
});

export async function POST(request: Request) {
  const { user, error } = await requireUser();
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

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Parol ma'lumotlari noto'g'ri kiritilgan",
      },
      { status: 400 },
    );
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });

  if (!dbUser) {
    return NextResponse.json({ error: "Foydalanuvchi topilmadi" }, { status: 404 });
  }

  const valid = await verifyPassword(
    parsed.data.currentPassword,
    dbUser.passwordHash,
  );
  if (!valid) {
    return NextResponse.json(
      { error: "Eski parol noto'g'ri" },
      { status: 400 },
    );
  }

  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return NextResponse.json(
      { error: "Yangi parol eskisi bilan bir xil bo'lmasligi kerak" },
      { status: 400 },
    );
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: newHash },
  });

  // Joriy sessiyadan tashqari boshqa sessiyalarni yopamiz
  const currentToken = await getRawSessionToken();
  await deleteUserSessions(user.id, currentToken);

  return NextResponse.json({ ok: true, message: "Parol muvaffaqiyatli yangilandi" });
}
