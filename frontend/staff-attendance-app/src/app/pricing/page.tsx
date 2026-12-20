
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import {
  getPublicSubscriptionPlans,
  type PublicSubscriptionPlan,
} from "@/services/public-subscriptions";

function formatPrice(amountMinor: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: currency.toUpperCase(),
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
}

function PlanCard({
  plan,
  upgradeMode,
}: {
  plan: PublicSubscriptionPlan;
  upgradeMode: boolean;
}) {
  const features = Object.entries(plan.features ?? {}).filter(
    ([, enabled]) => enabled,
  );

  return (
    <article className="flex flex-col rounded-2xl border border-line bg-white p-6 shadow-sm">
      <div>
        <h2 className="text-xl font-semibold text-ink">{plan.name}</h2>

        {plan.description && (
          <p className="mt-2 text-sm leading-6 text-ink-secondary">
            {plan.description}
          </p>
        )}
      </div>

      <div className="my-6 space-y-3">
        {plan.prices.map((price) => (
          <div key={price.id}>
            <p className="text-2xl font-bold text-ink">
              {formatPrice(price.amount_minor, price.currency)}
              <span className="text-sm font-normal text-ink-secondary">
                {" "}/ {price.billing_interval}
              </span>
            </p>
          </div>
        ))}

        {plan.prices.length === 0 && (
          <p className="text-base font-semibold text-ink-secondary">
            Contact us for pricing
          </p>
        )}
      </div>

      <div className="border-t border-line pt-5">
        <dl className="space-y-3 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-ink-secondary">Employees</dt>
            <dd className="font-medium text-ink">
              {plan.max_employees ?? "Unlimited"}
            </dd>
          </div>

          <div className="flex justify-between gap-3">
            <dt className="text-ink-secondary">Workplaces</dt>
            <dd className="font-medium text-ink">
              {plan.max_workplaces ?? "Unlimited"}
            </dd>
          </div>

          {plan.trial_days > 0 && (
            <div className="flex justify-between gap-3">
              <dt className="text-ink-secondary">Free trial</dt>
              <dd className="font-medium text-ink">
                {plan.trial_days} days
              </dd>
            </div>
          )}
        </dl>
      </div>

      <div className="my-6 border-t border-line pt-5">
        <h3 className="mb-3 text-sm font-semibold text-ink">
          Included features
        </h3>

        <ul className="space-y-2.5 text-sm text-ink-secondary">
          {features.length > 0 ? (
            features.map(([feature]) => (
              <li key={feature} className="flex items-center gap-2">
                <span className="font-semibold text-green-600">✓</span>
                <span className="capitalize">
                  {feature.replaceAll("_", " ")}
                </span>
              </li>
            ))
          ) : (
            <li>No additional features listed.</li>
          )}
        </ul>
      </div>

      <div className="mt-auto space-y-2 pt-4">
        {plan.prices.length > 0 ? (
          plan.prices.map((price) => (
            <Link
              key={price.id}
              href={
                upgradeMode
                  ? `/subscription/checkout?price_id=${price.id}`
                  : `/register?price_id=${price.id}`
              }
              className="flex min-h-11 items-center justify-center rounded-xl bg-brand-900 px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-brand-800"
            >
              {upgradeMode ? "Choose plan" : "Get started"} —{" "}
              {price.billing_interval}
            </Link>
          ))
        ) : (
          <p className="rounded-xl bg-surface px-4 py-3 text-center text-sm text-ink-secondary">
            Contact us for pricing
          </p>
        )}
      </div>
    </article>
  );
}

export default function PricingPage() {
  const [upgradeMode, setUpgradeMode] = useState(false);

  const {
    data: plans = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["public-subscription-plans"],
    queryFn: getPublicSubscriptionPlans,
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setUpgradeMode(params.get("upgrade") === "1");
  }, []);

  return (
    <main className="min-h-screen bg-surface px-4 py-12 sm:py-16">
      <div className="mx-auto max-w-7xl">
        <header className="mx-auto mb-12 max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">
            Staflo pricing
          </p>

          <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {upgradeMode
              ? "Choose your next plan"
              : "Plans that grow with your business"}
          </h1>

          <p className="mt-4 text-sm leading-6 text-ink-secondary sm:text-base">
            Choose the subscription that fits your workforce. Manage
            attendance, employees, and workplaces from one platform.
          </p>
        </header>

        {isLoading && (
          <p className="py-16 text-center text-sm text-ink-secondary">
            Loading subscription plans...
          </p>
        )}

        {isError && (
          <div className="py-16 text-center">
            <p className="text-sm text-red-600">
              Unable to load pricing plans.
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-4 min-h-10 rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink"
            >
              Try again
            </button>
          </div>
        )}

        {!isLoading && !isError && plans.length === 0 && (
          <p className="py-16 text-center text-sm text-ink-secondary">
            No subscription plans are currently available.
          </p>
        )}

        {!isLoading && !isError && plans.length > 0 && (
          <div className="grid items-stretch gap-5 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                upgradeMode={upgradeMode}
              />
            ))}
          </div>
        )}

        {upgradeMode && (
          <div className="mt-8 text-center">
            <Link
              href="/dashboard"
              className="text-sm font-medium text-ink-secondary underline-offset-4 hover:underline"
            >
              Back to dashboard
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
