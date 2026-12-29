"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Trophy,
  UserCircle,
  X,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { Identicon } from "@/components/Identicon";
import { ROLE_LABELS, ROLES, type Role } from "@/config/app";

export interface ShellUser {
  id: string;
  login: string;
  fullName: string;
  role: Role;
}

interface AppShellProps {
  user: ShellUser;
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Bosh sahifa",
    icon: LayoutDashboard,
    roles: [ROLES.OWNER, ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT],
  },
  {
    href: "/baholash",
    label: "Baholash",
    icon: ClipboardCheck,
    roles: [ROLES.OWNER, ROLES.ADMIN, ROLES.TEACHER],
  },
  {
    href: "/reyting",
    label: "Reyting",
    icon: Trophy,
    roles: [ROLES.OWNER, ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT],
  },
  {
    href: "/boshqaruv",
    label: "Boshqaruv",
    icon: Settings,
    roles: [ROLES.OWNER, ROLES.ADMIN],
  },
  {
    href: "/profil",
    label: "Profil",
    icon: UserCircle,
    roles: [ROLES.OWNER, ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT],
  },
];

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const visibleItems = NAV_ITEMS.filter((item) =>
    item.roles.includes(user.role),
  );

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between px-5 pt-6 pb-5">
        <Link href="/" onClick={() => setMobileOpen(false)}>
          <Logo />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
          aria-label="Menyuni yopish"
        >
          <X size={20} />
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-2">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                active
                  ? "bg-blue-50 text-primary"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <Icon
                size={19}
                className={active ? "text-primary" : "text-slate-400"}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-100 p-4 space-y-3">
        <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
          <Identicon seed={user.login} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">
              {user.fullName}
            </p>
            <p className="truncate text-xs text-slate-500">
              {ROLE_LABELS[user.role]} • @{user.login}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-100 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-100/80 transition disabled:opacity-60"
        >
          <LogOut size={17} />
          <span>{loggingOut ? "Chiqilmoqda..." : "Chiqish"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/70 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
            aria-label="Menyuni ochish"
          >
            <Menu size={20} />
          </button>
          <Logo />
        </div>
        <Identicon seed={user.login} size={34} />
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-slate-200/70 bg-white lg:block">
        {sidebarContent}
      </aside>

      {/* Main content */}
      <main className="lg:pl-64">
        <div className="mx-auto max-w-[1380px] p-4 sm:p-6 lg:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
