import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getAllStudentBalances, getGroupRankings } from "@/lib/coins";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const { error } = await requireUser();
  if (error) return error;

  const url = new URL(request.url);
  const tab = url.searchParams.get("tab") === "groups" ? "groups" : "students";
  const search = url.searchParams.get("search") ?? "";
  const groupId = url.searchParams.get("groupId") || undefined;

  const groupsFilter = await prisma.group.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  if (tab === "groups") {
    const groups = await getGroupRankings(search);
    return NextResponse.json({ tab, groups, groupsFilter });
  }

  const students = await getAllStudentBalances({ groupId, search });
  return NextResponse.json({ tab, students, groupsFilter });
}
