"use client";

import { useEffect, useState } from "react";
import { Check, History, KeyRound, Lock } from "lucide-react";
import { Identicon } from "@/components/Identicon";
import { CoinBadge } from "@/components/CoinBadge";
import { APP_CONFIG, ROLE_LABELS, ROLES, type Role } from "@/config/app";
import { formatDateTimeUz } from "@/lib/date";

interface ProfileHistoryItem {
  id: string;
  kind: "score" | "adjustment";
  amount: number;
  title: string;
  subtitle: string;
  actorName: string;
  reverted: boolean;
  createdAt: string;
}

interface ProfileData {
  user: {
    id: string;
    login: string;
    fullName: string;
    role: Role;
  };
  totalCoins: number;
  groups: Array<{ id: string; name: string }>;
  history: ProfileHistoryItem[];
}

export default function ProfilPage() {
  const [data, setData] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  useEffect(() => {
    fetch("/api/profile/history")
      .then((res) => res.json())
      .then((json) => setData(json))
      .finally(() => setLoading(false));
  }, []);

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);

    if (newPassword.length < APP_CONFIG.minPasswordLength) {
      setPwMsg({
        type: "err",
        text: `Yangi parol kamida ${APP_CONFIG.minPasswordLength} ta belgi bo'lishi kerak`,
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPwMsg({
        type: "err",
        text: "Yangi parol va tasdiqlash bir xil emas",
      });
      return;
    }

    setPwLoading(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPwMsg({ type: "err", text: json.error ?? "Xatolik yuz berdi" });
        return;
      }
      setPwMsg({
        type: "ok",
        text: "Parolingiz muvaffaqiyatli o'zgartirildi!",
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      setPwMsg({ type: "err", text: "Server bilan bog'lanishda xatolik" });
    } finally {
      setPwLoading(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="h-28 animate-pulse rounded-2xl bg-white shadow-card" />
        <div className="h-64 animate-pulse rounded-2xl bg-white shadow-card" />
      </div>
    );
  }

  const coinLabel =
    data.user.role === ROLES.STUDENT
      ? "Jami balans"
      : data.user.role === ROLES.TEACHER
        ? "Qo'yilgan coinlar"
        : "Berilgan qo'shimcha coinlar";

  return (
    <div className="space-y-6">
      {/* Profile Hero Card */}
      <div className="flex flex-col gap-4 rounded-2xl bg-white p-6 shadow-card border border-slate-100 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Identicon seed={data.user.login} size={64} />
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {data.user.fullName}
            </h1>
            <p className="text-sm text-slate-500">
              @{data.user.login} •{" "}
              <span className="font-medium text-primary">
                {ROLE_LABELS[data.user.role]}
              </span>
            </p>
            {data.groups.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {data.groups.map((g) => (
                  <span
                    key={g.id}
                    className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-primary"
                  >
                    {g.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col items-start sm:items-end gap-1 rounded-2xl bg-amber-50/60 border border-amber-100 px-5 py-3.5">
          <span className="text-xs font-medium text-amber-800/80">
            {coinLabel}
          </span>
          <CoinBadge amount={data.totalCoins} size="lg" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Coin History */}
        <section className="lg:col-span-2 rounded-2xl bg-white p-6 shadow-card border border-slate-100">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-primary">
              <History size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Coin tarixi</h2>
              <p className="text-xs text-slate-500">
                Oxirgi {data.history.length} ta yozuv
              </p>
            </div>
          </div>

          {data.history.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              Hozircha tarix bo&apos;sh.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.history.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold ${
                        item.reverted
                          ? "text-slate-400 line-through"
                          : "text-slate-900"
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {item.subtitle}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {formatDateTimeUz(item.createdAt)} • {item.actorName}
                    </p>
                  </div>
                  <CoinBadge
                    amount={item.amount}
                    prefix={item.amount > 0 ? "+" : ""}
                    size="sm"
                    muted={item.reverted}
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Change Password Form */}
        <section className="rounded-2xl bg-white p-6 shadow-card border border-slate-100 h-fit">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <KeyRound size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Parolni o&apos;zgartirish
              </h2>
              <p className="text-xs text-slate-500">
                Kamida {APP_CONFIG.minPasswordLength} ta belgi
              </p>
            </div>
          </div>

          <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
            {pwMsg && (
              <div
                className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium ${
                  pwMsg.type === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {pwMsg.type === "ok" && (
                  <Check size={15} className="mt-0.5 shrink-0" />
                )}
                <span>{pwMsg.text}</span>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Eski parol
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Yangi parol
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={APP_CONFIG.minPasswordLength}
                required
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Yangi parolni tasdiqlang
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={APP_CONFIG.minPasswordLength}
                required
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <button
              type="submit"
              disabled={pwLoading}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60 transition"
            >
              <Lock size={15} />
              {pwLoading ? "Saqlanmoqda..." : "Parolni yangilash"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
