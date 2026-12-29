"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Coins,
  KeyRound,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { ROLE_LABELS, ROLES, WEEKDAYS, type Role } from "@/config/app";
import { Identicon } from "@/components/Identicon";
import { CoinBadge } from "@/components/CoinBadge";
import { PasswordModal } from "@/components/PasswordModal";
import { AddCoinModal } from "@/components/AddCoinModal";
import { formatDateTimeUz } from "@/lib/date";

interface UserRow {
  id: string;
  login: string;
  fullName: string;
  role: Role;
  createdAt: string;
  teachingGroups: Array<{ id: string; name: string }>;
  groups: Array<{ id: string; name: string }>;
}

interface GroupRow {
  id: string;
  name: string;
  lessonDays: number[];
  lessonDaysLabel: string;
  teacherId: string | null;
  teacher: { id: string; login: string; fullName: string } | null;
  studentCount: number;
  students: Array<{ id: string; login: string; fullName: string }>;
}

interface AdjustmentRow {
  id: string;
  amount: number;
  reason: string;
  createdAt: string;
  revertedAt: string | null;
  revertReason: string | null;
  student: { id: string; login: string; fullName: string };
  createdBy: { id: string; fullName: string };
  revertedBy: { id: string; fullName: string } | null;
}

export default function BoshqaruvPage() {
  const [myRole, setMyRole] = useState<Role | null>(null);
  const [tab, setTab] = useState<"users" | "groups" | "coins">("users");
  const [roleFilter, setRoleFilter] = useState<"ALL" | Role>("ALL");

  const [users, setUsers] = useState<UserRow[]>([]);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [adjustments, setAdjustments] = useState<AdjustmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // User create modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserLogin, setNewUserLogin] = useState("");
  const [newUserRole, setNewUserRole] = useState<Role>(ROLES.STUDENT);
  const [newUserGroupIds, setNewUserGroupIds] = useState<string[]>([]);
  const [creatingUser, setCreatingUser] = useState(false);

  // One-time password modal
  const [pwModal, setPwModal] = useState<{
    open: boolean;
    title: string;
    login: string;
    fullName: string;
    password: string;
  }>({ open: false, title: "", login: "", fullName: "", password: "" });

  // Group modal (create / edit)
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupName, setGroupName] = useState("");
  const [groupTeacherId, setGroupTeacherId] = useState("");
  const [groupDays, setGroupDays] = useState<number[]>([1, 3, 5]);
  const [groupStudentIds, setGroupStudentIds] = useState<string[]>([]);
  const [savingGroup, setSavingGroup] = useState(false);

  // Add coin modal
  const [addCoinOpen, setAddCoinOpen] = useState(false);

  function showToast(type: "ok" | "err", text: string) {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  }

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, usersRes, groupsRes, adjRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/users"),
        fetch("/api/groups"),
        fetch("/api/coins/adjustments"),
      ]);
      const meData = await meRes.json();
      setMyRole(meData.user?.role ?? null);

      if (usersRes.ok) {
        const u = await usersRes.json();
        setUsers(u.users ?? []);
      }
      if (groupsRes.ok) {
        const g = await groupsRes.json();
        setGroups(g.groups ?? []);
      }
      if (adjRes.ok) {
        const a = await adjRes.json();
        setAdjustments(a.adjustments ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const isOwner = myRole === ROLES.OWNER;
  const isAllowed = myRole === ROLES.OWNER || myRole === ROLES.ADMIN;

  const teachers = users.filter((u) => u.role === ROLES.TEACHER);
  const students = users.filter((u) => u.role === ROLES.STUDENT);
  const visibleUsers =
    roleFilter === "ALL" ? users : users.filter((u) => u.role === roleFilter);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setCreatingUser(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: newUserName.trim(),
          login: newUserLogin.trim().toLowerCase(),
          role: newUserRole,
          groupIds: newUserRole === ROLES.STUDENT ? newUserGroupIds : [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error ?? "Foydalanuvchi yaratilmadi");
        return;
      }
      setUserModalOpen(false);
      setNewUserName("");
      setNewUserLogin("");
      setNewUserGroupIds([]);
      setPwModal({
        open: true,
        title: "Yangi foydalanuvchi yaratildi",
        login: data.user.login,
        fullName: data.user.fullName,
        password: data.temporaryPassword,
      });
      await loadAll();
    } catch {
      showToast("err", "Server bilan bog'lanishda xatolik");
    } finally {
      setCreatingUser(false);
    }
  }

  async function handleDeleteUser(target: UserRow) {
    if (!confirm(`${target.fullName} (@${target.login}) ni o'chirmoqchimisiz?`)) {
      return;
    }
    const res = await fetch(`/api/users/${target.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      showToast("err", data.error ?? "O'chirishda xatolik");
      return;
    }
    showToast("ok", "Foydalanuvchi o'chirildi");
    await loadAll();
  }

  async function handleResetPassword(target: UserRow) {
    if (
      !confirm(
        `${target.fullName} (@${target.login}) parolini yangi tasodifiy parolga tiklaysizmi?`,
      )
    ) {
      return;
    }
    const res = await fetch(`/api/users/${target.id}/reset-password`, {
      method: "POST",
    });
    const data = await res.json();
    if (!res.ok) {
      showToast("err", data.error ?? "Parolni tiklab bo'lmadi");
      return;
    }
    setPwModal({
      open: true,
      title: "Parol tiklandi",
      login: data.user.login,
      fullName: data.user.fullName,
      password: data.temporaryPassword,
    });
  }

  function openCreateGroupModal() {
    setEditingGroupId(null);
    setGroupName("");
    setGroupTeacherId("");
    setGroupDays([1, 3, 5]);
    setGroupStudentIds([]);
    setGroupModalOpen(true);
  }

  function openEditGroupModal(g: GroupRow) {
    setEditingGroupId(g.id);
    setGroupName(g.name);
    setGroupTeacherId(g.teacherId ?? "");
    setGroupDays(g.lessonDays);
    setGroupStudentIds(g.students.map((s) => s.id));
    setGroupModalOpen(true);
  }

  async function handleSaveGroup(e: React.FormEvent) {
    e.preventDefault();
    if (groupDays.length === 0) {
      showToast("err", "Kamida bitta dars kunini tanlang");
      return;
    }
    setSavingGroup(true);
    try {
      const url = editingGroupId
        ? `/api/groups/${editingGroupId}`
        : "/api/groups";
      const method = editingGroupId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: groupName.trim(),
          teacherId: groupTeacherId || null,
          lessonDays: groupDays,
          studentIds: groupStudentIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error ?? "Guruh saqlanmadi");
        return;
      }
      showToast("ok", editingGroupId ? "Guruh yangilandi" : "Guruh yaratildi");
      setGroupModalOpen(false);
      await loadAll();
    } catch {
      showToast("err", "Server bilan bog'lanishda xatolik");
    } finally {
      setSavingGroup(false);
    }
  }

  async function handleDeleteGroup(g: GroupRow) {
    if (!confirm(`"${g.name}" guruhini o'chirmoqchimisiz?`)) return;
    const res = await fetch(`/api/groups/${g.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      showToast("err", data.error ?? "Guruhni o'chirib bo'lmadi");
      return;
    }
    showToast("ok", "Guruh o'chirildi");
    await loadAll();
  }

  async function handleRevertAdjustment(adj: AdjustmentRow) {
    if (
      !confirm(
        `${adj.student.fullName} ga berilgan +${adj.amount} coin yozuvini bekor qilmoqchimisiz?`,
      )
    ) {
      return;
    }
    const res = await fetch(`/api/coins/adjustments/${adj.id}/revert`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ revertReason: "Admin tomonidan bekor qilindi" }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast("err", data.error ?? "Bekor qilib bo'lmadi");
      return;
    }
    showToast("ok", "Coin yozuvi bekor qilindi");
    await loadAll();
  }

  function toggleDay(dayId: number) {
    setGroupDays((prev) =>
      prev.includes(dayId)
        ? prev.filter((d) => d !== dayId)
        : [...prev, dayId].sort((a, b) => a - b),
    );
  }

  if (!loading && !isAllowed) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
        Bu bo&apos;lim faqat Owner va Admin uchun.
      </div>
    );
  }

  return (
    <div className="space-y-6">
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Boshqaruv
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Foydalanuvchilar, guruhlar va qo&apos;shimcha coinlar
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAddCoinOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800 hover:bg-amber-100 transition"
          >
            <Coins size={17} className="text-amber-600" />
            Coin qo&apos;shish
          </button>
          <button
            type="button"
            onClick={openCreateGroupModal}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <Plus size={17} />
            Guruh
          </button>
          <button
            type="button"
            onClick={() => {
              setNewUserRole(ROLES.STUDENT);
              setUserModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover transition"
          >
            <UserPlus size={17} />
            Foydalanuvchi
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-xl bg-white p-1 shadow-card border border-slate-100">
        <button
          type="button"
          onClick={() => setTab("users")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            tab === "users"
              ? "bg-primary text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Users size={16} />
          Foydalanuvchilar
        </button>
        <button
          type="button"
          onClick={() => setTab("groups")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            tab === "groups"
              ? "bg-primary text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Layers size={16} />
          Guruhlar
        </button>
        <button
          type="button"
          onClick={() => setTab("coins")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            tab === "coins"
              ? "bg-primary text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Coins size={16} />
          Coin tarixi
        </button>
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl bg-white shadow-card" />
      ) : tab === "users" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(["ALL", ROLES.OWNER, ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT] as const).map(
              (r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition border ${
                    roleFilter === r
                      ? "bg-blue-50 border-blue-200 text-primary"
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {r === "ALL" ? `Barchasi (${users.length})` : ROLE_LABELS[r]}
                </button>
              ),
            )}
          </div>

          <div className="rounded-2xl bg-white shadow-card border border-slate-100 overflow-hidden">
            <div className="table-scroll overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-slate-200/80 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Foydalanuvchi</th>
                    <th className="px-5 py-3.5">Rol</th>
                    <th className="px-5 py-3.5">Guruhlar</th>
                    <th className="px-5 py-3.5 text-right">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleUsers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-10 text-center text-sm text-slate-400"
                      >
                        Foydalanuvchilar topilmadi.
                      </td>
                    </tr>
                  ) : (
                    visibleUsers.map((u) => {
                      const canReset =
                        u.role === ROLES.STUDENT ||
                        u.role === ROLES.TEACHER ||
                        (u.role === ROLES.ADMIN && isOwner);
                      const canDelete =
                        u.role === ROLES.STUDENT ||
                        u.role === ROLES.TEACHER ||
                        (u.role === ROLES.ADMIN && isOwner);
                      const groupNames =
                        u.role === ROLES.TEACHER
                          ? u.teachingGroups.map((g) => g.name)
                          : u.groups.map((g) => g.name);

                      return (
                        <tr key={u.id} className="hover:bg-slate-50/60">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <Identicon seed={u.login} size={36} />
                              <div>
                                <p className="font-semibold text-slate-900">
                                  {u.fullName}
                                </p>
                                <p className="text-xs text-slate-400">
                                  @{u.login}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                u.role === ROLES.OWNER
                                  ? "bg-purple-50 text-purple-700"
                                  : u.role === ROLES.ADMIN
                                    ? "bg-blue-50 text-primary"
                                    : u.role === ROLES.TEACHER
                                      ? "bg-teal-50 text-teal-700"
                                      : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {ROLE_LABELS[u.role]}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-500">
                            {groupNames.length > 0 ? groupNames.join(", ") : "—"}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center justify-end gap-1.5">
                              {canReset && (
                                <button
                                  type="button"
                                  onClick={() => handleResetPassword(u)}
                                  title="Parolni tiklash"
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-blue-50 hover:text-primary hover:border-blue-200 transition"
                                >
                                  <KeyRound size={13} />
                                  Parol
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUser(u)}
                                  title="O'chirish"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-100 bg-red-50 text-red-600 hover:bg-red-100 transition"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : tab === "groups" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {groups.length === 0 ? (
            <div className="col-span-full rounded-2xl bg-white p-10 text-center text-sm text-slate-400 shadow-card border border-slate-100">
              Hali guruhlar yaratilmagan.
            </div>
          ) : (
            groups.map((g) => (
              <div
                key={g.id}
                className="flex flex-col justify-between rounded-2xl bg-white p-5 shadow-card border border-slate-100"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      {g.name}
                    </h3>
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-primary">
                      {g.lessonDaysLabel}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    O&apos;qituvchi:{" "}
                    <strong className="text-slate-800">
                      {g.teacher?.fullName ?? "Biriktirilmagan"}
                    </strong>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    O&apos;quvchilar:{" "}
                    <strong className="text-slate-800">
                      {g.studentCount} ta
                    </strong>
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => openEditGroupModal(g)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    <Pencil size={13} />
                    Tahrirlash
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteGroup(g)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-red-100 bg-red-50 text-red-600 hover:bg-red-100 transition"
                    title="Guruhni o'chirish"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-white shadow-card border border-slate-100 overflow-hidden">
          {adjustments.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              Hozircha qo&apos;shimcha coin yozuvlari yo&apos;q.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {adjustments.map((adj) => (
                <div
                  key={adj.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={`text-sm font-semibold ${
                          adj.revertedAt
                            ? "text-slate-400 line-through"
                            : "text-slate-900"
                        }`}
                      >
                        {adj.student.fullName} (@{adj.student.login})
                      </p>
                      {adj.revertedAt && (
                        <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-600">
                          Bekor qilingan
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Sabab: {adj.reason}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Berdi: {adj.createdBy.fullName} •{" "}
                      {formatDateTimeUz(adj.createdAt)}
                      {adj.revertedBy
                        ? ` • Bekor qildi: ${adj.revertedBy.fullName}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <CoinBadge
                      amount={adj.amount}
                      prefix="+"
                      size="sm"
                      muted={Boolean(adj.revertedAt)}
                    />
                    {!adj.revertedAt && (
                      <button
                        type="button"
                        onClick={() => handleRevertAdjustment(adj)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition"
                      >
                        <RotateCcw size={13} />
                        Bekor qilish
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create User Modal */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-100">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Yangi foydalanuvchi
              </h3>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Rol
                </label>
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as Role)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  {isOwner && <option value={ROLES.ADMIN}>Admin</option>}
                  <option value={ROLES.TEACHER}>O&apos;qituvchi</option>
                  <option value={ROLES.STUDENT}>O&apos;quvchi</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Ism-familiya
                </label>
                <input
                  type="text"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="Masalan: Sardor Karimov"
                  required
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Login
                </label>
                <input
                  type="text"
                  value={newUserLogin}
                  onChange={(e) => setNewUserLogin(e.target.value)}
                  placeholder="Masalan: sardor.k"
                  required
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Tasodifiy parol avtomatik yaratiladi va faqat bir marta ko&apos;rsatiladi.
                </p>
              </div>

              {newUserRole === ROLES.STUDENT && groups.length > 0 && (
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Guruhlar (ixtiyoriy)
                  </label>
                  <div className="max-h-32 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2.5">
                    {groups.map((g) => (
                      <label
                        key={g.id}
                        className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={newUserGroupIds.includes(g.id)}
                          onChange={() =>
                            setNewUserGroupIds((prev) =>
                              prev.includes(g.id)
                                ? prev.filter((id) => id !== g.id)
                                : [...prev, g.id],
                            )
                          }
                          className="rounded border-slate-300 text-primary focus:ring-primary"
                        />
                        <span>{g.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={creatingUser}
                  className="flex-1 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  {creatingUser ? "Yaratilmoqda..." : "Yaratish"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Group Modal */}
      {groupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl border border-slate-100">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingGroupId ? "Guruhni tahrirlash" : "Yangi guruh yaratish"}
              </h3>
              <button
                type="button"
                onClick={() => setGroupModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveGroup} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Guruh nomi
                </label>
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Masalan: Python Backend #1"
                  required
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  O&apos;qituvchi
                </label>
                <select
                  value={groupTeacherId}
                  onChange={(e) => setGroupTeacherId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option value="">Tanlanmagan</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} (@{t.login})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Dars kunlari
                </label>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((day) => {
                    const active = groupDays.includes(day.id);
                    return (
                      <button
                        key={day.id}
                        type="button"
                        onClick={() => toggleDay(day.id)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? "border-primary bg-primary text-white"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {day.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  O&apos;quvchilar ({groupStudentIds.length} ta tanlangan)
                </label>
                <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-3">
                  {students.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Hali o&apos;quvchilar yaratilmagan.
                    </p>
                  ) : (
                    students.map((st) => (
                      <label
                        key={st.id}
                        className="flex items-center gap-2.5 rounded-lg px-2 py-1 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={groupStudentIds.includes(st.id)}
                          onChange={() =>
                            setGroupStudentIds((prev) =>
                              prev.includes(st.id)
                                ? prev.filter((id) => id !== st.id)
                                : [...prev, st.id],
                            )
                          }
                          className="rounded border-slate-300 text-primary focus:ring-primary"
                        />
                        <span className="font-medium">{st.fullName}</span>
                        <span className="text-xs text-slate-400">
                          @{st.login}
                        </span>
                      </label>
                    ))
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setGroupModalOpen(false)}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={savingGroup}
                  className="flex-1 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  {savingGroup ? "Saqlanmoqda..." : "Saqlash"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PasswordModal
        open={pwModal.open}
        title={pwModal.title}
        login={pwModal.login}
        fullName={pwModal.fullName}
        password={pwModal.password}
        onClose={() => setPwModal((prev) => ({ ...prev, open: false }))}
      />

      <AddCoinModal
        open={addCoinOpen}
        students={students.map((s) => ({
          id: s.id,
          fullName: s.fullName,
          login: s.login,
        }))}
        onClose={() => setAddCoinOpen(false)}
        onSuccess={() => {
          showToast("ok", "Coin muvaffaqiyatli qo'shildi");
          loadAll();
        }}
      />
    </div>
  );
}
