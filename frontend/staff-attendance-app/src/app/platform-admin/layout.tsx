
"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  Users,
  CreditCard,
  Receipt,
  ClipboardList,
  Settings,
  Menu,
  X,
  LogOut,
  ShieldCheck,
} from "lucide-react";

import { PlatformAdminGuard } from "@/components/platform-admin/platform-admin-guard";
import { logoutPlatformAdmin } from "@/services/platform-admin-auth";
import { usePlatformAdminAuthStore } from "@/store/platform-admin-auth-store";

const navigation = [
  { label: "Overview", href: "/platform-admin", icon: LayoutDashboard },
  { label: "Businesses", href: "/platform-admin/businesses", icon: Building2 },
  { label: "Users", href: "/platform-admin/users", icon: Users },
  { label: "Subscriptions", href: "/platform-admin/subscriptions", icon: CreditCard },
  { label: "Payments", href: "/platform-admin/payments", icon: Receipt },
  { label: "Audit logs", href: "/platform-admin/audit-logs", icon: ClipboardList },
  { label: "Settings", href: "/platform-admin/settings", icon: Settings },
];

export default function PlatformAdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // The login page must not be wrapped in the admin dashboard.
  if (pathname === "/platform-admin/login") {
    return <>{children}</>;
  }

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      await logoutPlatformAdmin();
    } catch {
      // Clear local admin access even if the server is unreachable.
    } finally {
      usePlatformAdminAuthStore.getState().logout();
      router.replace("/platform-admin/login");
    }
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <PlatformAdminGuard>
      <div className="min-h-screen bg-surface lg:flex">
        {/* Desktop sidebar */}
        <aside className="hidden w-64 shrink-0 bg-brand-950 text-white lg:flex lg:flex-col">
          <div className="flex h-16 items-center gap-3 border-b border-white/10 px-6">
            <ShieldCheck className="size-6 text-brand-300" />
            <div>
              <p className="text-lg font-bold tracking-tight">Staflo</p>
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-brand-200">
                Platform Admin
              </p>
            </div>
          </div>

          <nav className="flex-1 space-y-1 px-3 py-6">
            {navigation.map((item) => {
              const active =
                item.href === "/platform-admin"
                  ? pathname === item.href
                  : pathname.startsWith(item.href);

              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition ${
                    active
                      ? "bg-white/10 text-white"
                      : "text-brand-100 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon className="size-[18px] shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-white/10 p-3">
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-brand-100 transition hover:bg-white/5 hover:text-white disabled:opacity-60"
            >
              <LogOut className="size-[18px]" />
              {loggingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </aside>

        {/* Mobile navigation */}
        {menuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button
              type="button"
              aria-label="Close navigation"
              onClick={closeMenu}
              className="absolute inset-0 size-full bg-slate-950/60 backdrop-blur-sm"
            />

            <aside className="absolute inset-y-0 left-0 flex w-[min(18rem,calc(100vw-2.5rem))] flex-col bg-brand-950 text-white shadow-2xl">
              <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="size-6 text-brand-300" />
                  <div>
                    <p className="font-bold">Staflo</p>
                    <p className="text-[10px] uppercase tracking-wider text-brand-200">
                      Platform Admin
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={closeMenu}
                  aria-label="Close menu"
                  className="flex size-10 items-center justify-center rounded-lg hover:bg-white/10"
                >
                  <X className="size-5" />
                </button>
              </div>

              <nav className="flex-1 space-y-1 px-3 py-6">
                {navigation.map((item) => {
                  const active =
                    item.href === "/platform-admin"
                      ? pathname === item.href
                      : pathname.startsWith(item.href);

                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={closeMenu}
                      className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition ${
                        active
                          ? "bg-white/10 text-white"
                          : "text-brand-100 hover:bg-white/5"
                      }`}
                    >
                      <Icon className="size-[18px]" />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>

              <div className="border-t border-white/10 p-3">
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm text-brand-100 hover:bg-white/5 disabled:opacity-60"
                >
                  <LogOut className="size-[18px]" />
                  {loggingOut ? "Signing out..." : "Sign out"}
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Main content */}
        <div className="flex min-h-screen min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Open navigation"
                className="flex size-10 items-center justify-center rounded-lg text-ink-secondary hover:bg-surface-secondary lg:hidden"
              >
                <Menu className="size-5" />
              </button>

              <div>
                <p className="text-sm font-semibold text-ink">
                  Platform administration
                </p>
                <p className="hidden text-xs text-ink-secondary sm:block">
                  Manage your Staflo platform
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-full border border-border px-3 py-1.5">
              <span className="size-2 rounded-full bg-emerald-500" />
              <span className="text-xs font-medium text-ink-secondary">
                Administrator
              </span>
            </div>
          </header>

          <main className="w-full flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <div className="mx-auto w-full max-w-[1500px]">
              {children}
            </div>
          </main>
        </div>
      </div>
    </PlatformAdminGuard>
  );
}
