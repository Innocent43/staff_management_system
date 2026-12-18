
"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { getSubscriptionPlans } from "@/services/platform-admin-subscriptions";

export default function PlatformSubscriptionsPage() {
  const {
    data: plans,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["platform-admin-subscription-plans"],
    queryFn: getSubscriptionPlans,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Subscription plans
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage subscription plans and pricing.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/platform-admin/subscriptions/new"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Create plan
          </Link>

          <button
            type="button"
            onClick={() => refetch()}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>
      </div>

      {isLoading && (
        <p className="text-sm text-slate-500">
          Loading subscription plans...
        </p>
      )}

      {isError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-700">
            Could not load subscription plans.
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-2 text-sm font-medium text-red-700 underline"
          >
            Try again
          </button>
        </div>
      )}

      {plans && (
        <>
          {plans.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center">
              <p className="font-medium text-slate-700">
                No subscription plans found.
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Create a plan to make it available for subscription management.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {plans.map((plan) => (
                <Link
                  key={plan.id}
                  href={`/platform-admin/subscriptions/${plan.id}`}
                  className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-blue-300 hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-semibold text-slate-900">
                        {plan.name}
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        {plan.code}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        plan.is_active
                          ? "bg-green-50 text-green-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {plan.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <p className="mt-4 min-h-10 text-sm text-slate-600">
                    {plan.description || "No description provided."}
                  </p>

                  <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
                    <div>
                      <p className="text-xs text-slate-500">Employees</p>
                      <p className="mt-1 text-sm font-medium text-slate-900">
                        {plan.max_employees ?? "Unlimited"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">Workplaces</p>
                      <p className="mt-1 text-sm font-medium text-slate-900">
                        {plan.max_workplaces ?? "Unlimited"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">Trial days</p>
                      <p className="mt-1 text-sm font-medium text-slate-900">
                        {plan.trial_days}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">Visibility</p>
                      <p className="mt-1 text-sm font-medium text-slate-900">
                        {plan.is_public ? "Public" : "Private"}
                      </p>
                    </div>
                  </div>

                  <p className="mt-4 text-sm font-medium text-blue-600">
                    Manage plan and pricing →
                  </p>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
