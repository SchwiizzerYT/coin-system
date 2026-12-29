"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCheck,
  Lock,
  Sparkles,
} from "lucide-react";
import { SCORE_CATEGORIES, type ScoreCategory } from "@/config/categories";
import { Identicon } from "@/components/Identicon";
import { CoinBadge } from "@/components/CoinBadge";
import { formatDateUz } from "@/lib/date";
import { ROLES, type Role } from "@/config/app";

interface GroupSummary {
  id: string;
  name: string;
  lessonDays: number[];
  lessonDaysLabel: string;
  studentCount: number;
  teacher: { id: string; fullName: string } | null;
}

interface SheetStudent {
  id: string;
  fullName: string;
  login: string;
  scores: Record<string, number>;
  dayTotal: number;
  totalBalance: number;
}

interface ScoresSheetResponse {
  group: {
    id: string;
    name: string;
    lessonDays: number[];
    lessonDaysFull: string;
    teacher: { id: string; fullName: string } | null;
  };
  date: string;
  today: string;
  weekdayName: string;
  isLessonDay: boolean;
  isToday: boolean;
  canEdit: boolean;
  lockReason: string | null;
  students: SheetStudent[];
}

export default function BaholashPage() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-white shadow-card" />}>
      <BaholashPageInner />
    </Suspense>
  );
}

function BaholashPageInner() {
  const searchParams = useSearchParams();
  const initialGroupId = searchParams.get("groupId") ?? "";

  const [role, setRole] = useState<Role | null>(null);
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState(initialGroupId);
  const [selectedDate, setSelectedDate] = useState("");
  const [sheet, setSheet] = useState<ScoresSheetResponse | null>(null);
  const [loadingGroups, setLoadingGroups] = useState(true);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [savingCell, setSavingCell] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});

  function showToast(type: "ok" | "err", text: string) {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/auth/me").then((r) => r.json()),
      fetch("/api/groups").then((r) => r.json()),
    ])
      .then(([meData, groupsData]) => {
        setRole(meData.user?.role ?? null);
        const list: GroupSummary[] = groupsData.groups ?? [];
        setGroups(list);
        if (list.length > 0) {
          const found = list.find((g) => g.id === initialGroupId);
          setSelectedGroupId(found ? found.id : list[0].id);
        }
      })
      .finally(() => setLoadingGroups(false));
  }, [initialGroupId]);

  const loadSheet = useCallback(async (groupId: string, date?: string) => {
    if (!groupId) return;
    setLoadingSheet(true);
    try {
      const qs = new URLSearchParams({ groupId });
      if (date) qs.set("date", date);
      const res = await fetch(`/api/scores?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error ?? "Jadval yuklanmadi");
        setSheet(null);
        return;
      }
      setSheet(data);
      if (!date && data.date) setSelectedDate(data.date);
      setDraftInputs({});
    } catch {
      showToast("err", "Server bilan bog'lanishda xatolik");
    } finally {
      setLoadingSheet(false);
    }
  }, []);

  useEffect(() => {
    if (selectedGroupId) {
      loadSheet(selectedGroupId, selectedDate || undefined);
    }
  }, [selectedGroupId, selectedDate, loadSheet]);

  async function saveScore(studentId: string, category: ScoreCategory, value: number) {
    if (!sheet || !sheet.canEdit) return;
    const cellKey = `${studentId}:${category.key}`;
    setSavingCell(cellKey);
    try {
      const res = await fetch("/api/scores", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId: sheet.group.id,
          studentId,
          date: sheet.date,
          category: category.key,
          value,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error ?? "Saqlanmadi");
        return;
      }
      setSheet((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          students: prev.students.map((st) =>
            st.id === studentId
              ? {
                  ...st,
                  scores: { ...st.scores, [category.key]: value },
                  dayTotal: data.dayTotal,
                  totalBalance: data.totalBalance,
                }
              : st,
          ),
        };
      });
      setDraftInputs((prev) => {
        const next = { ...prev };
        delete next[cellKey];
        return next;
      });
    } catch {
      showToast("err", "Server bilan bog'lanishda xatolik");
    } finally {
      setSavingCell(null);
    }
  }

  async function applyBulk(category: ScoreCategory, value: number) {
    if (!sheet || !sheet.canEdit) return;
    setBulkBusy(`${category.key}:${value}`);
    try {
      const res = await fetch("/api/scores/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId: sheet.group.id,
          date: sheet.date,
          category: category.key,
          value,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error ?? "Ommaviy saqlashda xatolik");
        return;
      }
      showToast(
        "ok",
        `"${category.label}" barcha o'quvchilarga ${value} coin qilib qo'llandi`,
      );
      await loadSheet(sheet.group.id, sheet.date);
    } catch {
      showToast("err", "Server bilan bog'lanishda xatolik");
    } finally {
      setBulkBusy(null);
    }
  }

  if (role === ROLES.STUDENT) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-800">
        <p className="font-semibold">Bu sahifa faqat o&apos;qituvchi va adminlar uchun.</p>
      </div>
    );
  }

  const buttonCategories = SCORE_CATEGORIES.filter((c) => c.type === "button");
  const isTeacher = role === ROLES.TEACHER;

  return (
    <div className="space-y-5">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-xl px-4 py-3 text-sm font-semibold shadow-lg border ${
            toast.type === "ok"
              ? "bg-emerald-600 text-white border-emerald-700"
              : "bg-red-600 text-white border-red-700"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Baholash
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Dars kuni o&apos;quvchilarga coin belgilash
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[200px]">
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Guruh
            </label>
            <select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-900 shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {groups.length === 0 && <option value="">Guruh yo&apos;q</option>}
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.lessonDaysLabel})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Sana
            </label>
            <input
              type="date"
              value={selectedDate}
              disabled={isTeacher}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-900 shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>
        </div>
      </div>

      {loadingGroups ? (
        <div className="h-48 animate-pulse rounded-2xl bg-white shadow-card" />
      ) : groups.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center shadow-card border border-slate-100">
          <p className="text-base font-semibold text-slate-700">
            Guruhlar topilmadi
          </p>
          <p className="mt-1 text-sm text-slate-400">
            {isTeacher
              ? "Sizga hali birorta guruh biriktirilmagan."
              : "Avval Boshqaruv bo'limidan guruh yarating."}
          </p>
        </div>
      ) : sheet ? (
        <>
          {/* Group info bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-5 py-4 shadow-card border border-slate-100">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 font-semibold text-primary">
                <CalendarDays size={15} />
                {formatDateUz(sheet.date)} • {sheet.weekdayName}
              </span>
              <span className="text-slate-500">
                Dars kunlari:{" "}
                <strong className="text-slate-800">
                  {sheet.group.lessonDaysFull}
                </strong>
              </span>
              {sheet.group.teacher && (
                <span className="text-slate-500">
                  O&apos;qituvchi:{" "}
                  <strong className="text-slate-800">
                    {sheet.group.teacher.fullName}
                  </strong>
                </span>
              )}
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                sheet.canEdit && sheet.isLessonDay
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : !sheet.canEdit
                    ? "bg-red-50 text-red-700 border border-red-200"
                    : "bg-amber-50 text-amber-700 border border-amber-200"
              }`}
            >
              {sheet.canEdit && sheet.isLessonDay ? (
                <>
                  <Check size={14} /> Dars kuni — baholash ochiq
                </>
              ) : !sheet.canEdit ? (
                <>
                  <Lock size={14} /> Bloklangan
                </>
              ) : (
                <>
                  <AlertTriangle size={14} /> Odatdagi dars kuni emas
                </>
              )}
            </span>
          </div>

          {/* Lock / Warning notice */}
          {sheet.lockReason && (
            <div
              className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
                !sheet.canEdit
                  ? "border-red-200 bg-red-50 text-red-800"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              {!sheet.canEdit ? (
                <Lock size={18} className="mt-0.5 shrink-0 text-red-600" />
              ) : (
                <AlertTriangle
                  size={18}
                  className="mt-0.5 shrink-0 text-amber-600"
                />
              )}
              <div>
                <p className="font-semibold">
                  {!sheet.canEdit
                    ? "Jadval bloklangan"
                    : "Ogohlantirish"}
                </p>
                <p className="mt-0.5">{sheet.lockReason}</p>
              </div>
            </div>
          )}

          {/* Bulk Apply buttons */}
          <div className="rounded-2xl bg-white p-4 shadow-card border border-slate-100">
            <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Sparkles size={14} className="text-primary" />
              Barchaga qo&apos;llash
            </div>
            <div className="flex flex-wrap gap-2">
              {buttonCategories.map((cat) => {
                const isBusy = bulkBusy === `${cat.key}:${cat.max}`;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    disabled={!sheet.canEdit || isBusy || sheet.students.length === 0}
                    onClick={() => applyBulk(cat, cat.max)}
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-45 disabled:cursor-not-allowed hover:opacity-90"
                    style={{
                      backgroundColor: cat.softBg,
                      borderColor: cat.border,
                      color: cat.color,
                    }}
                  >
                    <CheckCheck size={14} />
                    {cat.label} (+{cat.max})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grading Table */}
          <div className="rounded-2xl bg-white shadow-card border border-slate-100 overflow-hidden">
            <div className="table-scroll overflow-x-auto">
              <table className="w-full min-w-[1080px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/80">
                    <th className="sticky left-0 z-10 min-w-[230px] border-r border-slate-200/70 bg-slate-50 px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                      O&apos;quvchi
                    </th>
                    {SCORE_CATEGORIES.map((cat) => (
                      <th
                        key={cat.key}
                        className="px-2.5 py-3 text-center align-middle"
                      >
                        <div className="flex flex-col items-center gap-0.5">
                          <span
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: cat.color }}
                          />
                          <span className="whitespace-nowrap text-xs font-bold text-slate-700">
                            {cat.label}
                          </span>
                          <span className="text-[10px] font-medium text-slate-400">
                            {cat.type === "button"
                              ? `0 / ${cat.max}`
                              : `0–${cat.max}`}
                          </span>
                        </div>
                      </th>
                    ))}
                    <th className="border-l border-slate-200/70 bg-amber-50/50 px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-amber-800">
                      Jami
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingSheet ? (
                    <tr>
                      <td
                        colSpan={SCORE_CATEGORIES.length + 2}
                        className="py-12 text-center text-sm text-slate-400"
                      >
                        Yuklanmoqda...
                      </td>
                    </tr>
                  ) : sheet.students.length === 0 ? (
                    <tr>
                      <td
                        colSpan={SCORE_CATEGORIES.length + 2}
                        className="py-12 text-center text-sm text-slate-400"
                      >
                        Bu guruhda hali o&apos;quvchilar yo&apos;q.
                      </td>
                    </tr>
                  ) : (
                    sheet.students.map((st) => (
                      <tr
                        key={st.id}
                        className="group hover:bg-slate-50/70 transition-colors"
                      >
                        {/* Sticky Student Column */}
                        <td className="sticky left-0 z-10 border-r border-slate-200/70 bg-white px-4 py-3 group-hover:bg-slate-50">
                          <div className="flex items-center gap-3">
                            <Identicon seed={st.login} size={36} />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900">
                                {st.fullName}
                              </p>
                              <p className="truncate text-xs text-slate-400">
                                @{st.login}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Category Columns */}
                        {SCORE_CATEGORIES.map((cat) => {
                          const currentVal = st.scores[cat.key] ?? 0;
                          const cellKey = `${st.id}:${cat.key}`;
                          const isSaving = savingCell === cellKey;

                          if (cat.type === "button") {
                            const active = currentVal === cat.max;
                            return (
                              <td key={cat.key} className="px-2 py-2.5 text-center">
                                <button
                                  type="button"
                                  disabled={!sheet.canEdit || isSaving}
                                  onClick={() =>
                                    saveScore(
                                      st.id,
                                      cat,
                                      active ? 0 : cat.max,
                                    )
                                  }
                                  className="inline-flex h-9 min-w-[60px] items-center justify-center rounded-xl border px-2.5 text-xs font-bold tabular-nums transition disabled:cursor-not-allowed disabled:opacity-50"
                                  style={
                                    active
                                      ? {
                                          backgroundColor: cat.color,
                                          borderColor: cat.color,
                                          color: "#FFFFFF",
                                        }
                                      : {
                                          backgroundColor: "#FFFFFF",
                                          borderColor: "#E2E8F0",
                                          color: "#64748B",
                                        }
                                  }
                                >
                                  {isSaving
                                    ? "..."
                                    : active
                                      ? `+${cat.max}`
                                      : "0"}
                                </button>
                              </td>
                            );
                          }

                          // Input category (Imtihon, Vazifa)
                          const draftValue =
                            draftInputs[cellKey] !== undefined
                              ? draftInputs[cellKey]
                              : String(currentVal);

                          return (
                            <td key={cat.key} className="px-2 py-2.5 text-center">
                              <input
                                type="number"
                                min={cat.min}
                                max={cat.max}
                                step={1}
                                disabled={!sheet.canEdit || isSaving}
                                value={draftValue}
                                onChange={(e) =>
                                  setDraftInputs((prev) => ({
                                    ...prev,
                                    [cellKey]: e.target.value,
                                  }))
                                }
                                onBlur={() => {
                                  const raw = draftInputs[cellKey];
                                  if (raw === undefined) return;
                                  const parsed =
                                    raw.trim() === "" ? 0 : Number(raw);
                                  if (
                                    !Number.isInteger(parsed) ||
                                    parsed < cat.min ||
                                    parsed > cat.max
                                  ) {
                                    showToast(
                                      "err",
                                      `${cat.label}: ${cat.min}–${cat.max} oralig'ida butun son kiriting`,
                                    );
                                    setDraftInputs((prev) => {
                                      const next = { ...prev };
                                      delete next[cellKey];
                                      return next;
                                    });
                                    return;
                                  }
                                  if (parsed !== currentVal) {
                                    saveScore(st.id, cat, parsed);
                                  } else {
                                    setDraftInputs((prev) => {
                                      const next = { ...prev };
                                      delete next[cellKey];
                                      return next;
                                    });
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    (e.target as HTMLInputElement).blur();
                                  }
                                }}
                                className="h-9 w-[72px] rounded-xl border text-center text-xs font-bold tabular-nums focus:outline-none focus:ring-2 disabled:bg-slate-100 disabled:text-slate-400"
                                style={{
                                  borderColor:
                                    currentVal > 0 ? cat.border : "#E2E8F0",
                                  backgroundColor:
                                    currentVal > 0 ? cat.softBg : "#FFFFFF",
                                  color:
                                    currentVal > 0 ? cat.activeText : "#475569",
                                }}
                              />
                            </td>
                          );
                        })}

                        {/* Totals Column */}
                        <td className="border-l border-slate-200/70 bg-amber-50/30 px-4 py-2.5 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <CoinBadge amount={st.dayTotal} size="sm" prefix="+" />
                            <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                              Balans: {st.totalBalance.toLocaleString("ru-RU")}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
