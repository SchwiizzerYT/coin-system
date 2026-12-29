import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/config/app";
import { hashPassword, verifyPassword } from "@/lib/password";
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

async function ensureInitialOwner(login: string): Promise<void> {
  const envOwnerLogin = process.env.OWNER_LOGIN?.trim().toLowerCase();
  const envOwnerPassword = process.env.OWNER_PASSWORD;
  if (!envOwnerLogin || !envOwnerPassword) return;
  if (login !== envOwnerLogin) return;

  const existing = await prisma.user.findUnique({
    where: { login: envOwnerLogin },
    select: { id: true },
  });
  if (existing) return;

  const passwordHash = await hashPassword(envOwnerPassword);
  await prisma.user.create({
    data: {
      login: envOwnerLogin,
      fullName: "Tizim Egasi",
      passwordHash,
      role: ROLES.OWNER,
    },
  });
}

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

  try {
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

    await ensureInitialOwner(login);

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
  } catch (err) {
    console.error("Login API xatoligi:", err);
    return NextResponse.json(
      {
        error:
          "Serverda ichki xatolik yuz berdi. Ma'lumotlar bazasi ulanishi va Environment Variables sozlamalarini tekshiring.",
      },
      { status: 500 },
    );
  }
}
