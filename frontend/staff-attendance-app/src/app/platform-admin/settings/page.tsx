
"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getSubscriptionPlans,
  type SubscriptionPlan,
} from "@/services/platform-admin-subscriptions";
import {
  getPlatformSettings,
  updateSubscriptionDefaults,
  type SubscriptionDefaults,
} from "@/services/platform-admin-settings";

export default function PlatformSettingsPage() {
  const queryClient = useQueryClient();

  const [trialPlanCode, setTrialPlanCode] = useState("");
  const [freePlanCode, setFreePlanCode] = useState("");
  const [message, setMessage] = useState("");

  const plansQuery = useQuery({
    queryKey: ["platform-admin-subscription-plans"],
    queryFn: getSubscriptionPlans,
  });

  const settingsQuery = useQuery({
    queryKey: ["platform-admin-settings"],
    queryFn: getPlatformSettings,
  });

  useEffect(() => {
    const setting = settingsQuery.data?.find(
      (item) => item.key === "subscription_defaults",
    );

    if (!setting) return;

    const value = setting.value as Partial<SubscriptionDefaults>;

    setTrialPlanCode(value.trial_plan_code ?? "");
    setFreePlanCode(value.free_plan_code ?? "");
  }, [settingsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      updateSubscriptionDefaults({
        trial_plan_code: trialPlanCode,
        free_plan_code: freePlanCode,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["platform-admin-settings"],
      });

      setMessage("Subscription defaults saved successfully.");
    },
    onError: () => {
      setMessage("Unable to save subscription defaults.");
    },
  });

  const plans = (plansQuery.data ?? []).filter(
    (plan: SubscriptionPlan) => plan.is_active,
  );

  const isLoading = plansQuery.isLoading || settingsQuery.isLoading;

  const canSave =
    trialPlanCode !== "" &&
    freePlanCode !== "" &&
    trialPlanCode !== freePlanCode &&
    !saveMutation.isPending;

  if (isLoading) {
    return (
      <div className="p-6 text-sm text-gray-500">
        Loading platform settings...
      </div>
    );
  }

  if (plansQuery.isError || settingsQuery.isError) {
    return (
      <div className="p-6">
        <p className="text-sm text-red-600">
          Unable to load platform settings. Please refresh the page.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">
          Platform Settings
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage global subscription configuration for Staflo.
        </p>
      </div>

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-gray-900">
            Subscription defaults
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Choose which active plans are assigned as the default Free
            and Trial plans.
          </p>
        </div>

        {plans.length === 0 ? (
          <p className="text-sm text-amber-700">
            No active subscription plans found. Create or activate a plan first.
          </p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="trial-plan"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Default Trial plan
              </label>

              <select
                id="trial-plan"
                value={trialPlanCode}
                onChange={(event) => {
                  setTrialPlanCode(event.target.value);
                  setMessage("");
                }}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                <option value="">Select Trial plan</option>
                {plans.map((plan) => (
                  <option key={plan.id} value={plan.code}>
                    {plan.name} ({plan.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="free-plan"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Default Free plan
              </label>

              <select
                id="free-plan"
                value={freePlanCode}
                onChange={(event) => {
                  setFreePlanCode(event.target.value);
                  setMessage("");
                }}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                <option value="">Select Free plan</option>
                {plans.map((plan) => (
                  <option key={plan.id} value={plan.code}>
                    {plan.name} ({plan.code})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-gray-500">
            Trial and Free plans must be different.
          </p>

          <button
            type="button"
            disabled={!canSave}
            onClick={() => {
              setMessage("");
              saveMutation.mutate();
            }}
            className="rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saveMutation.isPending ? "Saving..." : "Save settings"}
          </button>
        </div>

        {message && (
          <p
            role="status"
            className={`mt-4 text-sm ${
              saveMutation.isError ? "text-red-600" : "text-green-700"
            }`}
          >
            {message}
          </p>
        )}
      </section>
    </div>
  );
}
