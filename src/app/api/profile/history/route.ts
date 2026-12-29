import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/config/app";
import { CATEGORY_MAP } from "@/config/categories";
import { requireUser } from "@/lib/auth";
import { getStudentTotalCoins } from "@/lib/coins";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  if (user.role === ROLES.STUDENT) {
    const [totalCoins, scores, adjustments, memberships] = await Promise.all([
      getStudentTotalCoins(user.id),
      prisma.scoreRecord.findMany({
        where: { studentId: user.id, value: { gt: 0 } },
        include: {
          group: { select: { name: true } },
          updatedBy: { select: { fullName: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 100,
      }),
      prisma.coinAdjustment.findMany({
        where: { studentId: user.id },
        include: {
          createdBy: { select: { fullName: true } },
          revertedBy: { select: { fullName: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.groupStudent.findMany({
        where: { studentId: user.id },
        include: { group: { select: { id: true, name: true } } },
      }),
    ]);

    const history = [
      ...scores.map((s) => ({
        id: `score-${s.id}`,
        kind: "score" as const,
        amount: s.value,
        title: CATEGORY_MAP[s.category]?.label ?? s.category,
        subtitle: `${s.group.name} • ${s.date}`,
        actorName: s.updatedBy.fullName,
        reverted: false,
        createdAt: s.updatedAt.toISOString(),
      })),
      ...adjustments.map((a) => ({
        id: `adj-${a.id}`,
        kind: "adjustment" as const,
        amount: a.amount,
        title: a.reason,
        subtitle: a.revertedAt
          ? `Bekor qilindi (${a.revertedBy?.fullName ?? "Admin"})`
          : "Qo'shimcha coin",
        actorName: a.createdBy.fullName,
        reverted: Boolean(a.revertedAt),
        createdAt: a.createdAt.toISOString(),
      })),
    ].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    return NextResponse.json({
      user,
      totalCoins,
      groups: memberships.map((m) => m.group),
      history,
    });
  }

  if (user.role === ROLES.TEACHER) {
    const [scores, groups] = await Promise.all([
      prisma.scoreRecord.findMany({
        where: { updatedById: user.id },
        include: {
          student: { select: { fullName: true, login: true } },
          group: { select: { name: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 100,
      }),
      prisma.group.findMany({
        where: { teacherId: user.id },
        select: { id: true, name: true },
      }),
    ]);

    const history = scores.map((s) => ({
      id: `score-${s.id}`,
      kind: "score" as const,
      amount: s.value,
      title: `${s.student.fullName} — ${CATEGORY_MAP[s.category]?.label ?? s.category}`,
      subtitle: `${s.group.name} • ${s.date}`,
      actorName: user.fullName,
      reverted: false,
      createdAt: s.updatedAt.toISOString(),
    }));

    return NextResponse.json({
      user,
      totalCoins: scores.reduce((acc, s) => acc + s.value, 0),
      groups,
      history,
    });
  }

  // OWNER / ADMIN
  const adjustments = await prisma.coinAdjustment.findMany({
    where: user.role === ROLES.OWNER ? {} : { createdById: user.id },
    include: {
      student: { select: { fullName: true, login: true } },
      createdBy: { select: { fullName: true } },
      revertedBy: { select: { fullName: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const history = adjustments.map((a) => ({
    id: `adj-${a.id}`,
    kind: "adjustment" as const,
    amount: a.amount,
    title: `${a.student.fullName} — ${a.reason}`,
    subtitle: a.revertedAt
      ? `Bekor qilindi (${a.revertedBy?.fullName ?? "Admin"})`
      : `Berdi: ${a.createdBy.fullName}`,
    actorName: a.createdBy.fullName,
    reverted: Boolean(a.revertedAt),
    createdAt: a.createdAt.toISOString(),
  }));

  return NextResponse.json({
    user,
    totalCoins: adjustments
      .filter((a) => !a.revertedAt)
      .reduce((acc, a) => acc + a.amount, 0),
    groups: [],
    history,
  });
}
