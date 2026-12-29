import { prisma } from "@/lib/prisma";
import { APP_CONFIG } from "@/config/app";

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim().slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim().slice(0, 64);
  return "local";
}

function makeKey(ip: string, login: string): string {
  return `${ip}:${login.toLowerCase().trim()}`.slice(0, 180);
}

export async function checkLoginRateLimit(
  ip: string,
  login: string,
): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const key = makeKey(ip, login);
  const now = new Date();
  const record = await prisma.loginAttempt.findUnique({ where: { key } });

  if (!record) return { allowed: true };

  if (record.blockedUntil && record.blockedUntil.getTime() > now.getTime()) {
    const retryAfterSeconds = Math.ceil(
      (record.blockedUntil.getTime() - now.getTime()) / 1000,
    );
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true };
}

export async function recordFailedLoginAttempt(
  ip: string,
  login: string,
): Promise<void> {
  const key = makeKey(ip, login);
  const now = new Date();
  const { maxAttempts, windowMs, blockMs } = APP_CONFIG.rateLimit;

  const existing = await prisma.loginAttempt.findUnique({ where: { key } });
  const windowExpired =
    !existing || now.getTime() - existing.windowStart.getTime() > windowMs;

  if (windowExpired) {
    await prisma.loginAttempt.upsert({
      where: { key },
      create: {
        key,
        attempts: 1,
        windowStart: now,
        blockedUntil: null,
      },
      update: {
        attempts: 1,
        windowStart: now,
        blockedUntil: null,
      },
    });
    return;
  }

  const nextAttempts = existing.attempts + 1;
  const blockedUntil =
    nextAttempts >= maxAttempts ? new Date(now.getTime() + blockMs) : null;

  await prisma.loginAttempt.update({
    where: { key },
    data: {
      attempts: nextAttempts,
      blockedUntil,
    },
  });
}

export async function clearLoginAttempts(
  ip: string,
  login: string,
): Promise<void> {
  const key = makeKey(ip, login);
  await prisma.loginAttempt.deleteMany({ where: { key } });
}
