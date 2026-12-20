
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { cn } from "@/lib/cn";
import { APP_NAME } from "@/lib/constants";
import {
  NAV_GROUP_TITLES,
  navItemsFor,
  type NavGroup,
} from "@/lib/permissions";
import type { Role } from "@/types/auth";

const GROUP_ORDER: NavGroup[] = ["main", "manage", "setup"];

type SidebarProps = {
  role: Role;
  collapsed?: boolean;
  onNavigate?: () => void;
  onToggleSidebar?: () => void;
};

export function Sidebar({
  role,
  collapsed = false,
  onNavigate,
  onToggleSidebar,
}: SidebarProps) {
  const pathname = usePathname();
  const items = navItemsFor(role);

  function isActive(href: string) {
    return href === "/dashboard"
      ? pathname === href
      : pathname.startsWith(href);
  }

  return (
    <nav
      aria-label="Main navigation"
      className={cn(
        "flex min-h-full flex-col py-6 text-white",
        collapsed ? "items-center px-2" : "px-4",
      )}
    >
      <div
        className={cn(
          "mb-8 flex w-full items-center",
          collapsed ? "flex-col gap-3" : "justify-between gap-2",
        )}
      >
        <Link
          href="/dashboard"
          onClick={onNavigate}
          title={collapsed ? APP_NAME : undefined}
          className={cn(
            "flex min-h-12 min-w-0 items-center rounded-xl py-2",
            collapsed ? "justify-center px-1" : "gap-3 px-2",
          )}
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-xl font-extrabold text-brand-950">
            S
          </span>

          {!collapsed && (
            <span className="min-w-0">
              <span className="block truncate text-xl font-bold tracking-tight text-white">
                {APP_NAME}
              </span>
              <span className="block text-sm text-brand-200">
                Workforce management
              </span>
            </span>
          )}
        </Link>

        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-brand-100 transition hover:bg-white/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-400"
          >
            {collapsed ? (
              <PanelLeftOpen className="size-5" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="size-5" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      <div className="flex w-full flex-1 flex-col gap-7">
        {GROUP_ORDER.map((group) => {
          const groupItems = items.filter(
            (item) => item.group === group,
          );

          if (!groupItems.length) return null;

          return (
            <section
              key={group}
              aria-label={NAV_GROUP_TITLES[group] ?? "Main"}
              className="w-full"
            >
              {!collapsed && NAV_GROUP_TITLES[group] && (
                <h2 className="mb-3 px-3 text-[11px] font-bold uppercase tracking-[0.12em] text-brand-300">
                  {NAV_GROUP_TITLES[group]}
                </h2>
              )}

              <ul className="space-y-1.5">
                {groupItems.map((item) => {
                  const active = isActive(item.href);

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        title={collapsed ? item.label : undefined}
                        aria-label={collapsed ? item.label : undefined}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "relative flex min-h-11 items-center rounded-xl py-2.5 text-sm font-medium transition-colors",
                          collapsed
                            ? "justify-center px-2"
                            : "gap-3 px-3.5",
                          active
                            ? "bg-brand-800 text-white"
                            : "text-brand-100 hover:bg-brand-900 hover:text-white",
                        )}
                      >
                        {active && (
                          <span
                            className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-brand-400"
                            aria-hidden="true"
                          />
                        )}

                        <item.icon
                          className={cn(
                            "size-5 shrink-0",
                            active ? "text-brand-300" : "text-brand-200",
                          )}
                          aria-hidden="true"
                        />

                        {!collapsed && <span>{item.label}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      {!collapsed && (
        <div className="mt-8 border-t border-white/10 px-3 pt-5">
          <p className="text-xs text-brand-200">
            Workforce operations, simplified.
          </p>
        </div>
      )}
    </nav>
  );
}
