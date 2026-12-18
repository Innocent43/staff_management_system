
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  createSubscriptionPlan,
  getSubscriptionFeatures,
} from "@/services/platform-admin-subscriptions";

export default function CreateSubscriptionPlanPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    code: "",
    name: "",
    description: "",
    is_active: true,
    is_public: true,
    sort_order: "0",
    max_employees: "",
    max_workplaces: "",
    trial_days: "0",
    features: {} as Record<string, boolean>,
  });

  const featuresQuery = useQuery({
    queryKey: ["platform-admin-subscription-features"],
    queryFn: getSubscriptionFeatures,
  });

  useEffect(() => {
    if (!featuresQuery.data) return;

    setForm((current) => ({
      ...current,
      features: Object.fromEntries(
        featuresQuery.data.map((feature) => [feature.code, false]),
      ),
    }));
  }, [featuresQuery.data]);

  const createMutation = useMutation({
    mutationFn: () =>
      createSubscriptionPlan({
        code: form.code.trim().toLowerCase(),
        name: form.name.trim(),
        description: form.description.trim() || null,
        is_active: form.is_active,
        is_public: form.is_public,
        sort_order: Number(form.sort_order),
        max_employees:
          form.max_employees === "" ? null : Number(form.max_employees),
        max_workplaces:
          form.max_workplaces === "" ? null : Number(form.max_workplaces),
        trial_days: Number(form.trial_days),
        features: form.features,
      }),
    onSuccess: (plan) => {
      router.push(`/platform-admin/subscriptions/${plan.id}`);
    },
  });

  const updateField = (field: string, value: string | boolean) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          Create subscription plan
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Configure a new plan and choose its included features.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMutation.mutate();
        }}
        className="space-y-6"
      >
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">Basic information</h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700">Plan code</span>
              <input
                required
                minLength={2}
                maxLength={50}
                value={form.code}
                onChange={(e) => updateField("code", e.target.value)}
                placeholder="starter"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>

            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700">Plan name</span>
              <input
                required
                minLength={2}
                maxLength={100}
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder="Starter"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>

            <label className="space-y-1 text-sm sm:col-span-2">
              <span className="font-medium text-slate-700">Description</span>
              <textarea
                rows={3}
                maxLength={500}
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>

            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700">Sort order</span>
              <input
                type="number"
                min="0"
                value={form.sort_order}
                onChange={(e) => updateField("sort_order", e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>

            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700">Trial days</span>
              <input
                type="number"
                min="0"
                value={form.trial_days}
                onChange={(e) => updateField("trial_days", e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>

            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700">Maximum employees</span>
              <input
                type="number"
                min="1"
                placeholder="Unlimited"
                value={form.max_employees}
                onChange={(e) => updateField("max_employees", e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>

            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700">Maximum workplaces</span>
              <input
                type="number"
                min="1"
                placeholder="Unlimited"
                value={form.max_workplaces}
                onChange={(e) => updateField("max_workplaces", e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
          </div>

          <div className="mt-5 flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => updateField("is_active", e.target.checked)}
              />
              Active plan
            </label>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.is_public}
                onChange={(e) => updateField("is_public", e.target.checked)}
              />
              Publicly visible
            </label>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">Included features</h2>

          {featuresQuery.isPending ? (
            <p className="mt-3 text-sm text-slate-500">Loading features...</p>
          ) : featuresQuery.isError ? (
            <p className="mt-3 text-sm text-red-600">
              Could not load available features.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {featuresQuery.data.map((feature) => (
                <label
                  key={feature.code}
                  className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3 last:border-0"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-800">
                      {feature.name}
                    </p>
                    <p className="text-sm text-slate-500">
                      {feature.description}
                    </p>
                  </div>

                  <input
                    type="checkbox"
                    checked={Boolean(form.features[feature.code])}
                    onChange={(e) =>
                      setForm((current) => ({
                        ...current,
                        features: {
                          ...current.features,
                          [feature.code]: e.target.checked,
                        },
                      }))
                    }
                  />
                </label>
              ))}
            </div>
          )}
        </section>

        {createMutation.isError && (
          <p className="text-sm text-red-600">
            Could not create the plan. Check the details and try again.
          </p>
        )}

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={
              createMutation.isPending ||
              !form.code.trim() ||
              !form.name.trim() ||
              featuresQuery.isError ||
              featuresQuery.isPending
            }
            className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {createMutation.isPending ? "Creating..." : "Create plan"}
          </button>
        </div>
      </form>
    </div>
  );
}
