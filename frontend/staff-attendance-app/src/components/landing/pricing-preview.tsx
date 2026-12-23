"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Check, RefreshCw } from "lucide-react";
import { getPublicSubscriptionPlans } from "@/services/public-subscriptions";

function formatPrice(amountMinor: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: currency.toUpperCase(),
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
}

export default function PricingPreview() {
  const {
    data: plans = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["public-subscription-plans"],
    queryFn: getPublicSubscriptionPlans,
  });

  return (
    <section id="pricing" className="bg-[#e6f2ec]">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.17em] text-[#16836f]">
              Straightforward plans
            </p>

            <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.045em] text-[#1b332d] sm:text-4xl">
              A plan that grows with your business.
            </h2>

            <p className="mt-4 text-base leading-7 text-[#65736c]">
              Compare the available plans and choose the subscription that
              fits your team.
            </p>
          </div>

          <Link
            href="/pricing"
            className="shrink-0 text-sm font-bold text-[#126e5d] underline underline-offset-4 hover:text-[#0b5145]"
          >
            View all pricing
          </Link>
        </div>

        {isLoading && (
          <p className="py-12 text-center text-sm text-[#65736c]">
            Loading current plans…
          </p>
        )}

        {isError && (
          <div className="py-12 text-center">
            <p className="text-sm text-[#9b3b36]">
              Pricing is temporarily unavailable.
            </p>

            <button
              type="button"
              onClick={() => refetch()}
              className="mt-3 inline-flex items-center gap-2 border border-[#b8cbc0] bg-white px-4 py-2 text-sm font-semibold text-[#294238]"
            >
              <RefreshCw size={14} />
              Try again
            </button>
          </div>
        )}

        {!isLoading && !isError && plans.length === 0 && (
          <p className="py-12 text-center text-sm text-[#65736c]">
            No public plans are currently available.
          </p>
        )}

        {!isLoading && !isError && plans.length > 0 && (
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {plans.slice(0, 3).map((plan, index) => {
              const price = [...plan.prices].sort((a, b) => {
                if (a.billing_interval === b.billing_interval) return 0;

                return a.billing_interval === "monthly" ? -1 : 1;
              })[0];

              const features = Object.entries(plan.features ?? {})
                .filter(([, enabled]) => enabled)
                .slice(0, 4);

              return (
                <article
                  key={plan.id}
                  className={`flex flex-col border bg-white p-6 ${
                    index === 1
                      ? "border-[#176e5d] shadow-[0_8px_24px_rgba(22,80,62,0.10)]"
                      : "border-[#dce7df]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-xl font-extrabold text-[#263c34]">
                        {plan.name}
                      </h3>

                      {plan.description && (
                        <p className="mt-2 min-h-10 text-sm leading-5 text-[#718078]">
                          {plan.description}
                        </p>
                      )}
                    </div>

                    {index === 1 && (
                      <span className="bg-[#e8f5ee] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-[#176e5d]">
                        Popular
                      </span>
                    )}
                  </div>

                  <div className="my-6">
                    {price ? (
                      <>
                        <p className="font-display text-3xl font-extrabold tracking-tight text-[#203b32]">
                          {formatPrice(price.amount_minor, price.currency)}
                        </p>

                        <p className="mt-1 text-xs text-[#718078]">
                          per{" "}
                          {price.billing_interval === "monthly"
                            ? "month"
                            : "year"}
                        </p>
                      </>
                    ) : (
                      <p className="font-display text-xl font-bold text-[#203b32]">
                        Contact us for pricing
                      </p>
                    )}
                  </div>

                  <div className="space-y-2 border-t border-[#e8eee9] pt-4 text-xs text-[#5f7068]">
                    <p>
                      {plan.max_employees == null
                        ? "Unlimited"
                        : plan.max_employees}{" "}
                      employees
                    </p>

                    <p>
                      {plan.max_workplaces == null
                        ? "Unlimited"
                        : plan.max_workplaces}{" "}
                      workplaces
                    </p>

                    {plan.trial_days > 0 && (
                      <p>{plan.trial_days}-day trial</p>
                    )}
                  </div>

                  {features.length > 0 && (
                    <ul className="mt-5 space-y-2 border-t border-[#e8eee9] pt-4">
                      {features.map(([feature]) => (
                        <li
                          key={feature}
                          className="flex items-center gap-2 text-xs text-[#5f7068]"
                        >
                          <Check
                            size={14}
                            className="shrink-0 text-[#16836f]"
                          />
                          <span className="capitalize">
                            {feature.replaceAll("_", " ")}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-auto pt-6">
                    {price ? (
                      <Link
                        href={`/register?price_id=${price.id}`}
                        className={`block px-4 py-3 text-center text-sm font-bold ${
                          index === 1
                            ? "bg-[#f4ad24] text-[#17342e] hover:bg-[#ffc24d]"
                            : "border border-[#9aafa4] text-[#294238] hover:bg-[#f4f8f5]"
                        }`}
                      >
                        Choose {plan.name}
                      </Link>
                    ) : (
                      <Link
                        href="/pricing"
                        className="block border border-[#9aafa4] px-4 py-3 text-center text-sm font-bold text-[#294238] hover:bg-[#f4f8f5]"
                      >
                        View plan details
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}