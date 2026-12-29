import { prisma } from "@/lib/prisma";
import { ROLES } from "@/config/app";
import { formatLessonDaysShort } from "@/lib/date";

export interface StudentBalanceRow {
  id: string;
  login: string;
  fullName: string;
  scoreTotal: number;
  adjustmentTotal: number;
  totalCoins: number;
  groups: Array<{ id: string; name: string }>;
}

export async function getStudentTotalCoins(studentId: string): Promise<number> {
  const [scoreAgg, adjAgg] = await Promise.all([
    prisma.scoreRecord.aggregate({
      where: { studentId },
      _sum: { value: true },
    }),
    prisma.coinAdjustment.aggregate({
      where: { studentId, revertedAt: null },
      _sum: { amount: true },
    }),
  ]);
  return (scoreAgg._sum.value ?? 0) + (adjAgg._sum.amount ?? 0);
}

export async function getAllStudentBalances(options?: {
  groupId?: string;
  search?: string;
}): Promise<StudentBalanceRow[]> {
  const where: Record<string, unknown> = { role: ROLES.STUDENT };

  if (options?.groupId) {
    where.groupMemberships = {
      some: { groupId: options.groupId },
    };
  }

  const [students, scoreGroups, adjGroups] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        login: true,
        fullName: true,
        groupMemberships: {
          select: {
            group: {
              select: { id: true, name: true },
            },
          },
        },
      },
      orderBy: { fullName: "asc" },
    }),
    prisma.scoreRecord.groupBy({
      by: ["studentId"],
      _sum: { value: true },
    }),
    prisma.coinAdjustment.groupBy({
      by: ["studentId"],
      where: { revertedAt: null },
      _sum: { amount: true },
    }),
  ]);

  const scoreMap = new Map(
    scoreGroups.map((s) => [s.studentId, s._sum.value ?? 0]),
  );
  const adjMap = new Map(
    adjGroups.map((a) => [a.studentId, a._sum.amount ?? 0]),
  );

  let rows: StudentBalanceRow[] = students.map((st) => {
    const scoreTotal = scoreMap.get(st.id) ?? 0;
    const adjustmentTotal = adjMap.get(st.id) ?? 0;
    return {
      id: st.id,
      login: st.login,
      fullName: st.fullName,
      scoreTotal,
      adjustmentTotal,
      totalCoins: scoreTotal + adjustmentTotal,
      groups: st.groupMemberships.map((gm) => gm.group),
    };
  });

  if (options?.search?.trim()) {
    const q = options.search.trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.login.toLowerCase().includes(q),
    );
  }

  rows.sort((a, b) => {
    if (b.totalCoins !== a.totalCoins) return b.totalCoins - a.totalCoins;
    return a.fullName.localeCompare(b.fullName, "uz");
  });

  return rows;
}

export interface GroupRankingRow {
  id: string;
  name: string;
  lessonDays: string;
  lessonDaysLabel: string;
  teacherName: string | null;
  studentCount: number;
  totalCoins: number;
  averageCoins: number;
}

export async function getGroupRankings(search?: string): Promise<GroupRankingRow[]> {
  const [groups, balances] = await Promise.all([
    prisma.group.findMany({
      include: {
        teacher: { select: { fullName: true } },
        students: { select: { studentId: true } },
      },
      orderBy: { name: "asc" },
    }),
    getAllStudentBalances(),
  ]);

  const balanceMap = new Map(balances.map((b) => [b.id, b.totalCoins]));

  let rows: GroupRankingRow[] = groups.map((g) => {
    const studentCount = g.students.length;
    const totalCoins = g.students.reduce(
      (acc, s) => acc + (balanceMap.get(s.studentId) ?? 0),
      0,
    );
    const averageCoins =
      studentCount > 0 ? Math.round(totalCoins / studentCount) : 0;
    return {
      id: g.id,
      name: g.name,
      lessonDays: g.lessonDays,
      lessonDaysLabel: formatLessonDaysShort(g.lessonDays),
      teacherName: g.teacher?.fullName ?? null,
      studentCount,
      totalCoins,
      averageCoins,
    };
  });

  if (search?.trim()) {
    const q = search.trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.teacherName?.toLowerCase().includes(q) ?? false),
    );
  }

  rows.sort((a, b) => {
    if (b.totalCoins !== a.totalCoins) return b.totalCoins - a.totalCoins;
    return a.name.localeCompare(b.name, "uz");
  });

  return rows;
}
