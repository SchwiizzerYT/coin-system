"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  Coins,
  GraduationCap,
  Layers,
  Trophy,
  Users,
} from "lucide-react";
import { ROLES, type Role } from "@/config/app";
import { CoinBadge } from "@/components/CoinBadge";
import { Identicon } from "@/components/Identicon";
import { formatDateTimeUz, formatDateUz } from "@/lib/date";

interface DashboardData {
  role: Role;
  today: string;
  stats: Record<string, number | null>;
  topStudents?: Array<{
    id: string;
    fullName: string;
    login: string;
    totalCoins: number;
    groups: Array<{ id: string; name: string }>;
  }>;
  recentAdjustments?: Array<{
    id: string;
    amount: number;
    reason: string;
    revertedAt: string | null;
    createdAt: string;
    student: { fullName: string; login: string };
    createdBy: { fullName: string };
  }>;
  groups?: Array<{
    id: string;
    name: string;
    lessonDaysLabel: string;
    studentCount?: number;
    isLessonToday?: boolean;
    teacherName?: string | null;
  }>;
}

function StatCard({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  accent: string;
}) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-card border border-slate-100/80">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
        </div>
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${accent}`}
        >
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Ma'lumot yuklanmadi");
        setData(json);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 animate-pulse rounded-xl bg-slate-200/70" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl bg-white shadow-card"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        {error ?? "Xatolik yuz berdi"}
      </div>
    );
  }

  const isStaff =
    data.role === ROLES.OWNER || data.role === ROLES.ADMIN;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Bosh sahifa
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Bugun: {formatDateUz(data.today)} (Asia/Tashkent)
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {data.role !== ROLES.STUDENT && (
            <Link
              href="/baholash"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover transition"
            >
              <ClipboardCheck size={17} />
              Baholashga o&apos;tish
            </Link>
          )}
          <Link
            href="/reyting"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <Trophy size={17} className="text-amber-500" />
            Reyting
          </Link>
        </div>
      </div>

      {/* Role-specific stats */}
      {isStaff && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Jami o'quvchilar"
            value={data.stats.studentCount ?? 0}
            icon={GraduationCap}
            accent="bg-blue-50 text-primary"
          />
          <StatCard
            label="O'qituvchilar"
            value={data.stats.teacherCount ?? 0}
            icon={Users}
            accent="bg-indigo-50 text-indigo-600"
          />
          <StatCard
            label="Guruhlar"
            value={data.stats.groupCount ?? 0}
            icon={Layers}
            accent="bg-teal-50 text-teal-600"
          />
          <StatCard
            label="Bugun berilgan coin"
            value={(data.stats.todayCoins ?? 0).toLocaleString("ru-RU")}
            icon={Coins}
            accent="bg-amber-50 text-amber-600"
          />
        </div>
      )}

      {data.role === ROLES.TEACHER && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Mening guruhlarim"
            value={data.stats.groupCount ?? 0}
            icon={Layers}
            accent="bg-blue-50 text-primary"
          />
          <StatCard
            label="Jami o'quvchilarim"
            value={data.stats.studentCount ?? 0}
            icon={GraduationCap}
            accent="bg-teal-50 text-teal-600"
          />
          <StatCard
            label="Bugun dars bor guruh"
            value={data.stats.todayLessonGroups ?? 0}
            icon={CalendarDays}
            accent="bg-violet-50 text-violet-600"
          />
          <StatCard
            label="Bugun qo'shilgan coin"
            value={(data.stats.todayCoins ?? 0).toLocaleString("ru-RU")}
            icon={Coins}
            accent="bg-amber-50 text-amber-600"
          />
        </div>
      )}

      {data.role === ROLES.STUDENT && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label="Jami coinlarim"
            value={(data.stats.totalCoins ?? 0).toLocaleString("ru-RU")}
            icon={Coins}
            accent="bg-amber-50 text-amber-600"
          />
          <StatCard
            label="Bugun olgan coin"
            value={(data.stats.todayCoins ?? 0).toLocaleString("ru-RU")}
            icon={ClipboardCheck}
            accent="bg-blue-50 text-primary"
          />
          <StatCard
            label="Umumiy reyting"
            value={
              data.stats.rank
                ? `${data.stats.rank} / ${data.stats.totalStudents}`
                : "—"
            }
            icon={Trophy}
            accent="bg-emerald-50 text-emerald-600"
          />
        </div>
      )}

      {/* Content sections */}
      {isStaff && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-2xl bg-white p-6 shadow-card border border-slate-100/80">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Top-5 o&apos;quvchilar
              </h2>
              <Link
                href="/reyting"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                Barchasi <ArrowRight size={14} />
              </Link>
            </div>
            {data.topStudents && data.topStudents.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {data.topStudents.map((st, idx) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                        {idx + 1}
                      </span>
                      <Identicon seed={st.login} size={36} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {st.fullName}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          @{st.login}
                          {st.groups[0] ? ` • ${st.groups[0].name}` : ""}
                        </p>
                      </div>
                    </div>
                    <CoinBadge amount={st.totalCoins} size="sm" />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400">
                Hozircha o&apos;quvchilar qo&apos;shilmagan.
              </p>
            )}
          </section>

          <section className="rounded-2xl bg-white p-6 shadow-card border border-slate-100/80">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Oxirgi qo&apos;shimcha coinlar
              </h2>
              <Link
                href="/boshqaruv"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                Boshqaruv <ArrowRight size={14} />
              </Link>
            </div>
            {data.recentAdjustments && data.recentAdjustments.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {data.recentAdjustments.map((adj) => (
                  <div
                    key={adj.id}
                    className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {adj.student.fullName}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {adj.reason}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {adj.createdBy.fullName} •{" "}
                        {formatDateTimeUz(adj.createdAt)}
                      </p>
                    </div>
                    <CoinBadge
                      amount={adj.amount}
                      prefix="+"
                      size="sm"
                      muted={Boolean(adj.revertedAt)}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400">
                Qo&apos;shimcha coin tarixi hozircha bo&apos;sh.
              </p>
            )}
          </section>
        </div>
      )}

      {data.role === ROLES.TEACHER && (
        <section className="rounded-2xl bg-white p-6 shadow-card border border-slate-100/80">
          <h2 className="mb-4 text-base font-bold text-slate-900">
            Mening guruhlarim
          </h2>
          {data.groups && data.groups.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.groups.map((g) => (
                <div
                  key={g.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 p-4 hover:border-blue-200 hover:bg-blue-50/20 transition"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-slate-900">{g.name}</h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          g.isLessonToday
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {g.isLessonToday ? "Bugun dars" : "Dars emas"}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      Dars kunlari: <strong>{g.lessonDaysLabel}</strong>
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      O&apos;quvchilar: <strong>{g.studentCount ?? 0}</strong> ta
                    </p>
                  </div>
                  <Link
                    href={`/baholash?groupId=${g.id}`}
                    className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-50 px-3 py-2 text-xs font-semibold text-primary hover:bg-blue-100 transition"
                  >
                    Baholashni ochish <ArrowRight size={14} />
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              Sizga hali guruh biriktirilmagan.
            </p>
          )}
        </section>
      )}

      {data.role === ROLES.STUDENT && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-2xl bg-white p-6 shadow-card border border-slate-100/80">
            <h2 className="mb-4 text-base font-bold text-slate-900">
              Mening guruhlarim
            </h2>
            {data.groups && data.groups.length > 0 ? (
              <div className="space-y-3">
                {data.groups.map((g) => (
                  <div
                    key={g.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4"
                  >
                    <h3 className="font-bold text-slate-900">{g.name}</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Dars kunlari: <strong>{g.lessonDaysLabel}</strong>
                    </p>
                    {g.teacherName && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        O&apos;qituvchi: <strong>{g.teacherName}</strong>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400">
                Siz hali birorta guruhga biriktirilmagansiz.
              </p>
            )}
          </section>

          <section className="rounded-2xl bg-white p-6 shadow-card border border-slate-100/80">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Top-5 o&apos;quvchilar
              </h2>
              <Link
                href="/reyting"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                Reyting <ArrowRight size={14} />
              </Link>
            </div>
            {data.topStudents && data.topStudents.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {data.topStudents.map((st, idx) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                        {idx + 1}
                      </span>
                      <Identicon seed={st.login} size={34} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {st.fullName}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          @{st.login}
                        </p>
                      </div>
                    </div>
                    <CoinBadge amount={st.totalCoins} size="sm" />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400">Hozircha ma&apos;lumot yo&apos;q.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
