import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getStudentTotalCoins } from "@/lib/coins";
import { ROLES } from "@/config/app";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  const totalCoins =
    user.role === ROLES.STUDENT ? await getStudentTotalCoins(user.id) : 0;

  return NextResponse.json({
    user: {
      id: user.id,
      login: user.login,
      fullName: user.fullName,
      role: user.role,
      totalCoins,
    },
  });
}
