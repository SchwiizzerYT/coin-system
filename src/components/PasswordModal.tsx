"use client";

import { useState } from "react";
import { Check, Copy, KeyRound, ShieldAlert, X } from "lucide-react";

interface PasswordModalProps {
  open: boolean;
  title: string;
  login: string;
  fullName: string;
  password: string;
  onClose: () => void;
}

export function PasswordModal({
  open,
  title,
  login,
  fullName,
  password,
  onClose,
}: PasswordModalProps) {
  const [copiedPass, setCopiedPass] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);

  if (!open) return null;

  async function copyText(text: string, type: "pass" | "all") {
    try {
      await navigator.clipboard.writeText(text);
      if (type === "pass") {
        setCopiedPass(true);
        setTimeout(() => setCopiedPass(false), 2000);
      } else {
        setCopiedAll(true);
        setTimeout(() => setCopiedAll(false), 2000);
      }
    } catch {
      // Fallback
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
      if (type === "pass") {
        setCopiedPass(true);
        setTimeout(() => setCopiedPass(false), 2000);
      } else {
        setCopiedAll(true);
        setTimeout(() => setCopiedAll(false), 2000);
      }
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-100">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <KeyRound size={20} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">{title}</h3>
              <p className="text-xs text-slate-500">{fullName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Yopish"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <ShieldAlert size={16} className="mt-0.5 shrink-0 text-amber-600" />
          <p>
            Bu parol xavfsizlik uchun <strong>faqat bir marta</strong>{" "}
            ko&apos;rsatilmoqda. Uni nusxalab olib foydalanuvchiga yetkazing.
          </p>
        </div>

        <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-500">Login:</span>
            <span className="font-mono font-semibold text-slate-900">
              {login}
            </span>
          </div>
          <div className="h-px bg-slate-200" />
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="text-slate-500">Parol:</span>
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-white px-2.5 py-1 font-mono font-bold text-blue-700 border border-slate-200 select-all">
                {password}
              </span>
              <button
                type="button"
                onClick={() => copyText(password, "pass")}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 transition"
                title="Parolni nusxalash"
              >
                {copiedPass ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
              </button>
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              copyText(`Login: ${login}\nParol: ${password}`, "all")
            }
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            {copiedAll ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
            {copiedAll ? "Nusxalandi" : "Hammasini nusxalash"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover transition"
          >
            Saqladim, yopish
          </button>
        </div>
      </div>
    </div>
  );
}
