
"use client";

import Link from "next/link";

import { ClockCard } from "@/components/attendance/clock-card";
import { TodayBoard } from "@/components/attendance/today-board";
import { TodaySummary } from "@/components/home/today-summary";
import { useMe } from "@/hooks/use-me";
import { isManager } from "@/lib/permissions";

export default function DashboardHomePage() {
  const { data: me } = useMe();

  if (!me) return null;

  const timezone = me.business.timezone;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-navy-900">
          Welcome, {me.user.full_name}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Here is your workforce overview.
        </p>
      </header>

      {me.role === "owner" && (
        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Grow your business with Staflo
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Explore subscription plans and unlock more workforce features.
            </p>
          </div>

          <Link
            href="/pricing?upgrade=1"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-brand-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
          >
            Upgrade plan
          </Link>
        </section>
      )}

      <ClockCard timezone={timezone} />

      {isManager(me.role) && (
        <>
          <TodaySummary />
          <TodayBoard timezone={timezone} />
        </>
      )}
    </div>
  );
}
