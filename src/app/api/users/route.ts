import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ROLES, type Role } from "@/config/app";
import { requireRole } from "@/lib/auth";
import { generateRandomPassword, hashPassword } from "@/lib/password";

const loginRegex = /^[a-z0-9._-]+$/;

const createUserSchema = z.object({
  login: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Login kamida 3 ta belgi bo'lishi kerak")
    .max(40, "Login 40 ta belgidan oshmasligi kerak")
    .regex(loginRegex, "Loginda faqat lotin harflari, raqamlar, nuqta, chiziqcha ishlatish mumkin"),
  fullName: z
    .string()
    .trim()
    .min(2, "Ism-familiya kamida 2 ta belgi bo'lishi kerak")
    .max(100),
  role: z.enum([ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT]),
  groupIds: z.array(z.string()).optional(),
});

export async function GET(request: Request) {
  const { user, error } = await requireRole([ROLES.OWNER, ROLES.ADMIN]);
  if (error) return error;

  const url = new URL(request.url);
  const roleParam = url.searchParams.get("role");
  const search = url.searchParams.get("search")?.trim().toLowerCase() ?? "";

  const where: Record<string, unknown> = {};
  if (
    roleParam &&
    [ROLES.OWNER, ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT].includes(
      roleParam as Role,
    )
  ) {
    where.role = roleParam;
  } else if (user.role === ROLES.ADMIN) {
    // Admin boshqa adminlar ro'yxatini ham ko'ra oladi, lekin yarata/o'chira olmaydi
  }

  const users = await prisma.user.findMany({
    where,
    select: {
      id: true,
      login: true,
      fullName: true,
      role: true,
      createdAt: true,
      teachingGroups: {
        select: { id: true, name: true },
      },
      groupMemberships: {
        select: {
          group: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: [{ createdAt: "desc" }],
  });

  const filtered = search
    ? users.filter(
        (u) =>
          u.fullName.toLowerCase().includes(search) ||
          u.login.toLowerCase().includes(search),
      )
    : users;

  return NextResponse.json({
    users: filtered.map((u) => ({
      id: u.id,
      login: u.login,
      fullName: u.fullName,
      role: u.role,
      createdAt: u.createdAt,
      teachingGroups: u.teachingGroups,
      groups: u.groupMemberships.map((gm) => gm.group),
    })),
  });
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

  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ma'lumotlar noto'g'ri" },
      { status: 400 },
    );
  }

  const { login, fullName, role, groupIds } = parsed.data;

  // Faqat OWNER admin yarata oladi
  if (role === ROLES.ADMIN && user.role !== ROLES.OWNER) {
    return NextResponse.json(
      { error: "Admin yaratish faqat tizim egasi (Owner) ga ruxsat etilgan" },
      { status: 403 },
    );
  }

  const existing = await prisma.user.findUnique({ where: { login } });
  if (existing) {
    return NextResponse.json(
      { error: "Bu login allaqachon band" },
      { status: 409 },
    );
  }

  const temporaryPassword = generateRandomPassword(12);
  const passwordHash = await hashPassword(temporaryPassword);

  const created = await prisma.user.create({
    data: {
      login,
      fullName,
      role,
      passwordHash,
      createdById: user.id,
      ...(role === ROLES.STUDENT && groupIds && groupIds.length > 0
        ? {
            groupMemberships: {
              create: Array.from(new Set(groupIds)).map((groupId) => ({
                groupId,
              })),
            },
          }
        : {}),
    },
    select: {
      id: true,
      login: true,
      fullName: true,
      role: true,
      createdAt: true,
    },
  });

  // Parol faqat shu bir martalik javobda qaytariladi; bazada faqat bcrypt hash saqlanadi.
  return NextResponse.json(
    {
      user: created,
      temporaryPassword,
    },
    { status: 201 },
  );
}
