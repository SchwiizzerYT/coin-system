import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/config/app";
import { requireUser } from "@/lib/auth";
import {
  formatLessonDaysShort,
  getTodayTashkent,
  isLessonDay,
} from "@/lib/date";
import { getAllStudentBalances, getStudentTotalCoins } from "@/lib/coins";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  const today = getTodayTashkent();

  if (user.role === ROLES.OWNER || user.role === ROLES.ADMIN) {
    const [
      studentCount,
      teacherCount,
      adminCount,
      groupCount,
      todayScoreAgg,
      totalScoreAgg,
      totalAdjAgg,
      topStudents,
      recentAdjustments,
    ] = await Promise.all([
      prisma.user.count({ where: { role: ROLES.STUDENT } }),
      prisma.user.count({ where: { role: ROLES.TEACHER } }),
      prisma.user.count({ where: { role: ROLES.ADMIN } }),
      prisma.group.count(),
      prisma.scoreRecord.aggregate({
        where: { date: today },
        _sum: { value: true },
      }),
      prisma.scoreRecord.aggregate({ _sum: { value: true } }),
      prisma.coinAdjustment.aggregate({
        where: { revertedAt: null },
        _sum: { amount: true },
      }),
      getAllStudentBalances(),
      prisma.coinAdjustment.findMany({
        include: {
          student: { select: { fullName: true, login: true } },
          createdBy: { select: { fullName: true } },
          revertedBy: { select: { fullName: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 6,
      }),
    ]);

    return NextResponse.json({
      role: user.role,
      today,
      stats: {
        studentCount,
        teacherCount,
        adminCount,
        groupCount,
        todayCoins: todayScoreAgg._sum.value ?? 0,
        totalCoins:
          (totalScoreAgg._sum.value ?? 0) + (totalAdjAgg._sum.amount ?? 0),
      },
      topStudents: topStudents.slice(0, 5),
      recentAdjustments,
    });
  }

  if (user.role === ROLES.TEACHER) {
    const groups = await prisma.group.findMany({
      where: { teacherId: user.id },
      include: {
        students: { select: { studentId: true } },
      },
      orderBy: { name: "asc" },
    });

    const studentIds = Array.from(
      new Set(groups.flatMap((g) => g.students.map((s) => s.studentId))),
    );

    const todayScoreAgg = await prisma.scoreRecord.aggregate({
      where: { updatedById: user.id, date: today },
      _sum: { value: true },
    });

    return NextResponse.json({
      role: user.role,
      today,
      stats: {
        groupCount: groups.length,
        studentCount: studentIds.length,
        todayLessonGroups: groups.filter((g) => isLessonDay(today, g.lessonDays))
          .length,
        todayCoins: todayScoreAgg._sum.value ?? 0,
      },
      groups: groups.map((g) => ({
        id: g.id,
        name: g.name,
        lessonDaysLabel: formatLessonDaysShort(g.lessonDays),
        studentCount: g.students.length,
        isLessonToday: isLessonDay(today, g.lessonDays),
      })),
    });
  }

  // STUDENT
  const [totalCoins, todayScoreAgg, allBalances, myGroups] = await Promise.all([
    getStudentTotalCoins(user.id),
    prisma.scoreRecord.aggregate({
      where: { studentId: user.id, date: today },
      _sum: { value: true },
    }),
    getAllStudentBalances(),
    prisma.groupStudent.findMany({
      where: { studentId: user.id },
      include: {
        group: {
          include: { teacher: { select: { fullName: true } } },
        },
      },
    }),
  ]);

  const rankIndex = allBalances.findIndex((b) => b.id === user.id);

  return NextResponse.json({
    role: user.role,
    today,
    stats: {
      totalCoins,
      todayCoins: todayScoreAgg._sum.value ?? 0,
      rank: rankIndex >= 0 ? rankIndex + 1 : null,
      totalStudents: allBalances.length,
    },
    groups: myGroups.map((m) => ({
      id: m.group.id,
      name: m.group.name,
      lessonDaysLabel: formatLessonDaysShort(m.group.lessonDays),
      teacherName: m.group.teacher?.fullName ?? null,
    })),
    topStudents: allBalances.slice(0, 5),
  });
}
