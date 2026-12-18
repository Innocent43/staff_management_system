
"use client";

import {
  Building2,
  Users,
  CreditCard,
  Wallet,
  RefreshCw,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import {
  getPlatformDashboard,
  type PlatformCurrencyTotal,
} from "@/services/platform-admin-dashboard";

type StatCardProps = {
  label: string;
  value: number;
  description: string;
  icon: LucideIcon;
};

function StatCard({
  label,
  value,
  description,
  icon: Icon,
}: StatCardProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <Icon size={20} className="text-slate-400" />
      </div>

      <p className="mt-3 text-3xl font-semibold text-slate-900">
        {value.toLocaleString()}
      </p>

      <p className="mt-1 text-sm text-slate-500">{description}</p>
    </div>
  );
}

function StatusRow({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center justify-between py-3">
      <span className="text-sm text-slate-600">{label}</span>
      <span className="text-sm font-semibold text-slate-900">
        {value.toLocaleString()}
      </span>
    </div>
  );
}

function CurrencyTotals({
  title,
  items,
}: {
  title: string;
  items: PlatformCurrencyTotal[];
}) {
  return (
    <div>
      <h3 className="text-sm font-medium text-slate-500">{title}</h3>

      {items.length === 0 ? (
        <p className="mt-3 text-sm text-slate-400">No payments recorded.</p>
      ) : (
        <div className="mt-2 space-y-2">
          {items.map((item) => (
            <div
              key={item.currency}
              className="flex justify-between text-sm"
            >
              <span className="text-slate-600">{item.currency}</span>
              <span className="font-semibold text-slate-900">
                {new Intl.NumberFormat("en-NG", {
                  style: "currency",
                  currency: item.currency,
                }).format(item.amount_minor / 100)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PlatformAdminDashboardPage() {
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["platform-admin-dashboard"],
    queryFn: getPlatformDashboard,
    staleTime: 30_000,
    retry: 1,
  });

  if (isLoading) {
    return (
      <div className="py-16 text-center text-sm text-slate-500">
        Loading dashboard...
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-6">
        <p className="font-medium text-slate-900">
          Unable to load dashboard
        </p>
        <p className="mt-1 text-sm text-slate-500">
          {error instanceof Error ? error.message : "An unexpected error occurred."}
        </p>
        <button
          onClick={() => refetch()}
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Platform overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor businesses, users, subscriptions and payments.
          </p>
        </div>

        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={isFetching ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Businesses"
          value={data.businesses.total}
          description={`${data.businesses.active} active`}
          icon={Building2}
        />
        <StatCard
          label="Users"
          value={data.users.total}
          description={`${data.users.active} active`}
          icon={Users}
        />
        <StatCard
          label="Active subscriptions"
          value={data.subscriptions.active}
          description={`${data.subscriptions.trialing} currently trialing`}
          icon={CreditCard}
        />
        <StatCard
          label="Payment transactions"
          value={data.payments.total}
          description={`${data.payments.succeeded} successful`}
          icon={Wallet}
        />
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">
            Subscription status
          </h2>
          <div className="mt-3 divide-y divide-slate-100">
            <StatusRow label="Active" value={data.subscriptions.active} />
            <StatusRow label="Trialing" value={data.subscriptions.trialing} />
            <StatusRow label="Past due" value={data.subscriptions.past_due} />
            <StatusRow label="Canceled" value={data.subscriptions.canceled} />
            <StatusRow label="Expired" value={data.subscriptions.expired} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">
            Payment status
          </h2>
          <div className="mt-3 divide-y divide-slate-100">
            <StatusRow label="Succeeded" value={data.payments.succeeded} />
            <StatusRow label="Pending" value={data.payments.pending} />
            <StatusRow label="Failed" value={data.payments.failed} />
            <StatusRow label="Refunded" value={data.payments.refunded} />
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-slate-900">
          Payment totals
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Successful payment amounts, grouped by currency.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
          <CurrencyTotals
            title="Today"
            items={data.payments.today_totals_by_currency}
          />
          <CurrencyTotals
            title="This month"
            items={data.payments.month_totals_by_currency}
          />
          <CurrencyTotals
            title="This year"
            items={data.payments.year_totals_by_currency}
          />
        </div>
      </section>
    </div>
  );
}
