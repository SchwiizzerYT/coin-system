import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { createSession, setSessionCookie } from "@/lib/auth";
import {
  checkLoginRateLimit,
  clearLoginAttempts,
  getClientIp,
  recordFailedLoginAttempt,
} from "@/lib/rate-limit";

const loginSchema = z.object({
  login: z.string().trim().min(1, "Login kiriting").max(80),
  password: z.string().min(1, "Parol kiriting").max(200),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "So'rov ma'lumotlari noto'g'ri" },
      { status: 400 },
    );
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Login va parolni kiriting" },
      { status: 400 },
    );
  }

  const login = parsed.data.login.toLowerCase();
  const password = parsed.data.password;
  const ip = getClientIp(request);

  const rate = await checkLoginRateLimit(ip, login);
  if (!rate.allowed) {
    const minutes = Math.ceil((rate.retryAfterSeconds ?? 60) / 60);
    return NextResponse.json(
      {
        error: `Juda ko'p noto'g'ri urinish. Iltimos, ${minutes} daqiqadan keyin qayta urinib ko'ring.`,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSeconds ?? 60),
        },
      },
    );
  }

  const user = await prisma.user.findUnique({
    where: { login },
    select: {
      id: true,
      login: true,
      fullName: true,
      role: true,
      passwordHash: true,
    },
  });

  if (!user) {
    await recordFailedLoginAttempt(ip, login);
    return NextResponse.json(
      { error: "Login yoki parol noto'g'ri" },
      { status: 401 },
    );
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    await recordFailedLoginAttempt(ip, login);
    return NextResponse.json(
      { error: "Login yoki parol noto'g'ri" },
      { status: 401 },
    );
  }

  await clearLoginAttempts(ip, login);
  const { rawToken, expiresAt } = await createSession(user.id);

  const response = NextResponse.json({
    user: {
      id: user.id,
      login: user.login,
      fullName: user.fullName,
      role: user.role,
    },
  });

  setSessionCookie(response, rawToken, expiresAt);
  return response;
}
