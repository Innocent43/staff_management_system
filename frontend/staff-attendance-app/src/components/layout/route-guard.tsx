
"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe } from "@/hooks/use-me";
import { NAV_ITEMS } from "@/lib/permissions";

export function RouteGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const me = useMe();

  const rule = NAV_ITEMS.find(
    (item) =>
      item.href !== "/dashboard" &&
      (pathname === item.href || pathname.startsWith(`${item.href}/`)),
  );

  if (!rule) return <>{children}</>;

  if (me.isPending || !me.data) {
    return <Skeleton className="h-40 w-full" />;
  }

  if (me.isError) {
    return null;
  }

  if (!rule.roles.includes(me.data.role)) {
    return (
      <EmptyState
        title="Access restricted"
        text="You do not have permission to view this page. Ask the business owner if you need access."
      />
    );
  }

  return <>{children}</>;
}
