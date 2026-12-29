import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { APP_CONFIG, type Role } from "@/config/app";

export interface AuthUser {
  id: string;
  login: string;
  fullName: string;
  role: Role;
  createdAt: Date;
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("SESSION_SECRET .env faylida to'g'ri sozlanmagan");
  }
  return secret;
}

function hashToken(rawToken: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(rawToken)
    .digest("hex");
}

function shouldUseSecureCookie(): boolean {
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;
  if (process.env.VERCEL === "1") return true;
  return false; // Local HTTP va dev/test muhitida httpOnly cookie to'g'ri ishlashi uchun
}

export async function createSession(userId: string): Promise<{
  rawToken: string;
  expiresAt: Date;
}> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + APP_CONFIG.sessionMaxAgeSeconds * 1000);

  await prisma.session.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
    },
  });

  return { rawToken, expiresAt };
}

export function setSessionCookie(
  response: NextResponse,
  rawToken: string,
  expiresAt: Date,
): void {
  response.cookies.set({
    name: APP_CONFIG.sessionCookieName,
    value: rawToken,
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    expires: expiresAt,
    maxAge: APP_CONFIG.sessionMaxAgeSeconds,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: APP_CONFIG.sessionCookieName,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 0,
  });
}

export async function deleteCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(APP_CONFIG.sessionCookieName)?.value;
  if (!rawToken) return;
  try {
    const tokenHash = hashToken(rawToken);
    await prisma.session.deleteMany({ where: { tokenHash } });
  } catch {
    // ignore if secret missing or already deleted
  }
}

export async function deleteUserSessions(
  userId: string,
  keepRawToken?: string,
): Promise<void> {
  if (keepRawToken) {
    const keepHash = hashToken(keepRawToken);
    await prisma.session.deleteMany({
      where: {
        userId,
        tokenHash: { not: keepHash },
      },
    });
  } else {
    await prisma.session.deleteMany({ where: { userId } });
  }
}

export async function getRawSessionToken(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(APP_CONFIG.sessionCookieName)?.value;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(APP_CONFIG.sessionCookieName)?.value;
  if (!rawToken) return null;

  let tokenHash: string;
  try {
    tokenHash = hashToken(rawToken);
  } catch {
    return null;
  }

  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          login: true,
          fullName: true,
          role: true,
          createdAt: true,
        },
      },
    },
  });

  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.deleteMany({ where: { id: session.id } });
    return null;
  }

  return {
    ...session.user,
    role: session.user.role as Role,
  };
}

export async function requireUser(): Promise<
  { user: AuthUser; error: null } | { user: null; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json(
        { error: "Tizimga kirish talab qilinadi" },
        { status: 401 },
      ),
    };
  }
  return { user, error: null };
}

export async function requireRole(
  allowedRoles: Role[],
): Promise<
  { user: AuthUser; error: null } | { user: null; error: NextResponse }
> {
  const res = await requireUser();
  if (res.error) return res;
  if (!allowedRoles.includes(res.user.role)) {
    return {
      user: null,
      error: NextResponse.json(
        { error: "Bu amal uchun sizda ruxsat yo'q" },
        { status: 403 },
      ),
    };
  }
  return { user: res.user, error: null };
}
