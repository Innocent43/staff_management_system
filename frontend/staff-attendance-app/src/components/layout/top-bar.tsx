
"use client";

import {
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/auth-store";
import type { MeResponse } from "@/types/auth";
import { Avatar } from "@/components/ui/avatar";
import { logoutUser } from "@/services/auth";

type TopBarProps = {
  me: MeResponse;
  onOpenMenu: () => void;
  onToggleSidebar: () => void;
  sidebarCollapsed: boolean;
};

export function TopBar({
  me,
  onOpenMenu,
  onToggleSidebar,
  sidebarCollapsed,
}: TopBarProps) {
  const router = useRouter();
  const logout = useAuthStore((state) => state.logout);

  async function handleLogout() {
    try {
      await logoutUser();
    } finally {
      logout();
      router.replace("/login");
    }
  }

  return (
    <header className="sticky top-0 z-30 flex min-h-[68px] items-center justify-between gap-3 border-b border-line bg-white/95 px-3 backdrop-blur sm:px-6">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
          className="flex size-10 shrink-0 items-center justify-center rounded-lg text-brand-900 transition hover:bg-brand-50 focus-visible:outline-brand-500 lg:hidden"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!sidebarCollapsed}
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden size-10 shrink-0 items-center justify-center rounded-lg text-brand-900 transition hover:bg-brand-50 focus-visible:outline-brand-500 lg:flex"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="size-5" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="size-5" aria-hidden="true" />
          )}
        </button>

        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink sm:text-base">
            {me.business.name}
          </p>
          <p className="hidden text-xs text-ink-muted sm:block">
            Workforce dashboard
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        <div className="hidden items-center gap-3 sm:flex">
          <Avatar
            name={me.user.full_name}
            imageUrl={me.user.profile_image_url}
            size="md"
          />

          <div className="max-w-44">
            <p className="truncate text-sm font-semibold text-ink">
              {me.user.full_name}
            </p>
            <p className="text-xs capitalize text-ink-secondary">
              {me.role}
            </p>
          </div>
        </div>

        <div className="hidden h-8 w-px bg-line sm:block" />

        <Button
          variant="ghost"
          onClick={handleLogout}
          aria-label="Sign out"
          className="min-h-10 min-w-10"
        >
          <LogOut className="size-5" />
          <span className="hidden sm:inline">Sign out</span>
        </Button>
      </div>
    </header>
  );
}
