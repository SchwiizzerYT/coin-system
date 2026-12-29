"use client";

import { useCallback, useEffect, useState } from "react";
import { Award, Medal, Search, Trophy, Users } from "lucide-react";
import { Identicon } from "@/components/Identicon";
import { CoinBadge } from "@/components/CoinBadge";

interface StudentRankRow {
  id: string;
  login: string;
  fullName: string;
  totalCoins: number;
  groups: Array<{ id: string; name: string }>;
}

interface GroupRankRow {
  id: string;
  name: string;
  lessonDaysLabel: string;
  teacherName: string | null;
  studentCount: number;
  totalCoins: number;
  averageCoins: number;
}

interface GroupFilterOption {
  id: string;
  name: string;
}

function PodiumCard({
  place,
  title,
  subtitle,
  seed,
  coins,
  tall = false,
}: {
  place: 1 | 2 | 3;
  title: string;
  subtitle: string;
  seed: string;
  coins: number;
  tall?: boolean;
}) {
  const styles = {
    1: {
      ring: "ring-amber-300",
      pedestal: "from-amber-400 via-yellow-400 to-amber-500 text-amber-950",
      badge: "bg-amber-100 text-amber-800 border-amber-300",
      icon: <Trophy size={26} className="text-amber-500 drop-shadow-sm" />,
      height: "h-28 sm:h-32",
    },
    2: {
      ring: "ring-slate-300",
      pedestal: "from-slate-300 via-slate-200 to-slate-400 text-slate-800",
      badge: "bg-slate-100 text-slate-700 border-slate-300",
      icon: <Medal size={22} className="text-slate-500" />,
      height: "h-20 sm:h-24",
    },
    3: {
      ring: "ring-orange-300",
      pedestal: "from-orange-300 via-amber-200 to-orange-400 text-orange-950",
      badge: "bg-orange-50 text-orange-800 border-orange-200",
      icon: <Award size={22} className="text-orange-600" />,
      height: "h-16 sm:h-20",
    },
  }[place];

  return (
    <div
      className={`flex flex-col items-center justify-end ${
        tall ? "order-2" : place === 2 ? "order-1" : "order-3"
      }`}
    >
      <div className="mb-2 flex flex-col items-center text-center">
        <div className="mb-1.5">{styles.icon}</div>
        <div className={`rounded-full p-0.5 ring-4 ${styles.ring}`}>
          <Identicon seed={seed} size={tall ? 60 : 48} />
        </div>
        <p className="mt-2.5 max-w-[140px] truncate text-sm font-bold text-slate-900">
          {title}
        </p>
        <p className="max-w-[140px] truncate text-xs text-slate-500">
          {subtitle}
        </p>
        <div className="mt-2">
          <CoinBadge amount={coins} size="sm" />
        </div>
      </div>

      <div
        className={`flex w-full items-center justify-center rounded-t-2xl bg-gradient-to-b font-extrabold text-3xl shadow-inner ${styles.pedestal} ${styles.height}`}
      >
        {place}
      </div>
    </div>
  );
}

export default function ReytingPage() {
  const [tab, setTab] = useState<"students" | "groups">("students");
  const [search, setSearch] = useState("");
  const [groupId, setGroupId] = useState("");
  const [students, setStudents] = useState<StudentRankRow[]>([]);
  const [groups, setGroups] = useState<GroupRankRow[]>([]);
  const [groupsFilter, setGroupsFilter] = useState<GroupFilterOption[]>([]);
  const [loading, setLoading] = useState(true);

  const loadRanking = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ tab });
      if (search.trim()) qs.set("search", search.trim());
      if (tab === "students" && groupId) qs.set("groupId", groupId);
      const res = await fetch(`/api/ranking?${qs.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setGroupsFilter(data.groupsFilter ?? []);
        if (tab === "students") {
          setStudents(data.students ?? []);
        } else {
          setGroups(data.groups ?? []);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [tab, search, groupId]);

  useEffect(() => {
    const timer = setTimeout(loadRanking, 150);
    return () => clearTimeout(timer);
  }, [loadRanking]);

  const top3Students = students.slice(0, 3);
  const top3Groups = groups.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Reyting
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Eng faol o&apos;quvchilar va guruhlar jadvali
          </p>
        </div>

        {/* Tabs */}
        <div className="inline-flex rounded-xl bg-white p-1 shadow-card border border-slate-100">
          <button
            type="button"
            onClick={() => setTab("students")}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === "students"
                ? "bg-primary text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            O&apos;quvchilar
          </button>
          <button
            type="button"
            onClick={() => setTab("groups")}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === "groups"
                ? "bg-primary text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Guruhlar
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            size={17}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              tab === "students"
                ? "Ism yoki @login bo'yicha qidirish..."
                : "Guruh nomi yoki o'qituvchi bo'yicha qidirish..."
            }
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        {tab === "students" && (
          <select
            value={groupId}
            onChange={(e) => setGroupId(e.target.value)}
            className="min-w-[200px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="">Barcha guruhlar</option>
            {groupsFilter.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl bg-white shadow-card" />
      ) : tab === "students" ? (
        <>
          {/* Top-3 Podium */}
          {top3Students.length > 0 && (
            <div className="rounded-2xl bg-white px-4 pt-6 pb-0 shadow-card border border-slate-100">
              <div className="mx-auto grid max-w-2xl grid-cols-3 items-end gap-3 sm:gap-6">
                {top3Students[1] ? (
                  <PodiumCard
                    place={2}
                    title={top3Students[1].fullName}
                    subtitle={`@${top3Students[1].login}`}
                    seed={top3Students[1].login}
                    coins={top3Students[1].totalCoins}
                  />
                ) : (
                  <div className="order-1" />
                )}

                <PodiumCard
                  place={1}
                  title={top3Students[0].fullName}
                  subtitle={`@${top3Students[0].login}`}
                  seed={top3Students[0].login}
                  coins={top3Students[0].totalCoins}
                  tall
                />

                {top3Students[2] ? (
                  <PodiumCard
                    place={3}
                    title={top3Students[2].fullName}
                    subtitle={`@${top3Students[2].login}`}
                    seed={top3Students[2].login}
                    coins={top3Students[2].totalCoins}
                  />
                ) : (
                  <div className="order-3" />
                )}
              </div>
            </div>
          )}

          {/* Full list */}
          <div className="rounded-2xl bg-white shadow-card border border-slate-100 overflow-hidden">
            {students.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-400">
                O&apos;quvchilar topilmadi.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {students.map((st, idx) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 transition"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          idx === 0
                            ? "bg-amber-100 text-amber-800"
                            : idx === 1
                              ? "bg-slate-200 text-slate-700"
                              : idx === 2
                                ? "bg-orange-100 text-orange-800"
                                : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <Identicon seed={st.login} size={40} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {st.fullName}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          @{st.login}
                          {st.groups.length > 0
                            ? ` • ${st.groups.map((g) => g.name).join(", ")}`
                            : ""}
                        </p>
                      </div>
                    </div>
                    <CoinBadge amount={st.totalCoins} size="md" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          {/* Groups Top-3 Podium */}
          {top3Groups.length > 0 && (
            <div className="rounded-2xl bg-white px-4 pt-6 pb-0 shadow-card border border-slate-100">
              <div className="mx-auto grid max-w-2xl grid-cols-3 items-end gap-3 sm:gap-6">
                {top3Groups[1] ? (
                  <PodiumCard
                    place={2}
                    title={top3Groups[1].name}
                    subtitle={`${top3Groups[1].studentCount} o'quvchi`}
                    seed={`group-${top3Groups[1].name}`}
                    coins={top3Groups[1].totalCoins}
                  />
                ) : (
                  <div className="order-1" />
                )}

                <PodiumCard
                  place={1}
                  title={top3Groups[0].name}
                  subtitle={`${top3Groups[0].studentCount} o'quvchi`}
                  seed={`group-${top3Groups[0].name}`}
                  coins={top3Groups[0].totalCoins}
                  tall
                />

                {top3Groups[2] ? (
                  <PodiumCard
                    place={3}
                    title={top3Groups[2].name}
                    subtitle={`${top3Groups[2].studentCount} o'quvchi`}
                    seed={`group-${top3Groups[2].name}`}
                    coins={top3Groups[2].totalCoins}
                  />
                ) : (
                  <div className="order-3" />
                )}
              </div>
            </div>
          )}

          {/* Groups List */}
          <div className="rounded-2xl bg-white shadow-card border border-slate-100 overflow-hidden">
            {groups.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-400">
                Guruhlar topilmadi.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {groups.map((g, idx) => (
                  <div
                    key={g.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50/70 transition"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          idx === 0
                            ? "bg-amber-100 text-amber-800"
                            : idx === 1
                              ? "bg-slate-200 text-slate-700"
                              : idx === 2
                                ? "bg-orange-100 text-orange-800"
                                : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <Identicon seed={`group-${g.name}`} size={40} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {g.name}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {g.teacherName ? `${g.teacherName} • ` : ""}
                          {g.lessonDaysLabel} •{" "}
                          <span className="inline-flex items-center gap-1">
                            <Users size={11} /> {g.studentCount} o&apos;quvchi
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="hidden sm:inline text-xs text-slate-400">
                        O&apos;rtacha: <strong>{g.averageCoins}</strong>
                      </span>
                      <CoinBadge amount={g.totalCoins} size="md" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
