
"use client";

import { useParams } from "next/navigation";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { updateSubscriptionPlan,createSubscriptionPrice,
updateSubscriptionPrice, } from "@/services/platform-admin-subscriptions";
import {
  getSubscriptionPlan,
  getSubscriptionPlanPrices,
  getSubscriptionFeatures,
} from "@/services/platform-admin-subscriptions";

export default function SubscriptionPlanDetailPage() {
  const { planId } = useParams<{ planId: string }>();
  const id = Number(planId);

  const queryClient = useQueryClient();

  const [form, setForm] = useState({
    name: "",
    description: "",
    is_active: true,
    is_public: true,
    max_employees: "",
    max_workplaces: "",
    trial_days: "0",
    features: {} as Record<string, boolean>,
  });

  const planQuery = useQuery({
    queryKey: ["platform-admin-subscription-plan", id],
    queryFn: () => getSubscriptionPlan(id),
    enabled: Number.isInteger(id) && id > 0,
  });

  const pricesQuery = useQuery({
    queryKey: ["platform-admin-subscription-prices", id],
    queryFn: () => getSubscriptionPlanPrices(id),
    enabled: Number.isInteger(id) && id > 0,
  });

  const featuresQuery = useQuery({
    queryKey: ["platform-admin-subscription-features"],
    queryFn: getSubscriptionFeatures,
  });

    useEffect(() => {
    if (!planQuery.data) return;

    const plan = planQuery.data;

    setForm({
      name: plan.name,
      description: plan.description ?? "",
      is_active: plan.is_active,
      is_public: plan.is_public,
      max_employees: plan.max_employees?.toString() ?? "",
      max_workplaces: plan.max_workplaces?.toString() ?? "",
      trial_days: plan.trial_days.toString(),
      features: plan.features,
    });
  }, [planQuery.data]);

    const updateMutation = useMutation({
    mutationFn: () =>
      updateSubscriptionPlan(id, {
        name: form.name.trim(),
        description: form.description.trim() || null,
        is_active: form.is_active,
        is_public: form.is_public,
        max_employees:
          form.max_employees === "" ? null : Number(form.max_employees),
        max_workplaces:
          form.max_workplaces === "" ? null : Number(form.max_workplaces),
        trial_days: Number(form.trial_days),
        features: form.features,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["platform-admin-subscription-plan", id],
      });
    },
  });


  const [priceForm, setPriceForm] = useState({
    currency: "NGN",
    amount: "",
    billing_interval: "monthly",
  });

  const createPriceMutation = useMutation({
    mutationFn: () =>
      createSubscriptionPrice(id, {
        currency: priceForm.currency.trim().toUpperCase(),
        amount_minor: Math.round(Number(priceForm.amount) * 100),
        billing_interval: priceForm.billing_interval,
      }),
    onSuccess: () => {
      setPriceForm({
        currency: "NGN",
        amount: "",
        billing_interval: "monthly",
      });
      queryClient.invalidateQueries({
        queryKey: ["platform-admin-subscription-prices", id],
      });
    },
  });

  const updatePriceMutation = useMutation({
    mutationFn: ({
      priceId,
      isActive,
    }: {
      priceId: number;
      isActive: boolean;
    }) => updateSubscriptionPrice(priceId, { is_active: isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["platform-admin-subscription-prices", id],
      });
    },
  });


  if (planQuery.isPending) {
    return <div className="p-6 text-sm text-slate-500">Loading plan...</div>;
  }

  if (planQuery.isError || !planQuery.data) {
    return (
      <div className="p-6 text-sm text-red-600">
        Could not load this subscription plan.
      </div>
    );
  }

  const plan = planQuery.data;
  const prices = pricesQuery.data ?? [];
  const features = featuresQuery.data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-8 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          {plan.name}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage this subscription plan and its pricing.
        </p>
      </div>

     
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">
            Edit plan
          </h2>
          <button
            type="button"
            onClick={() => updateMutation.mutate()}
            disabled={updateMutation.isPending || !form.name.trim()}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {updateMutation.isPending ? "Saving..." : "Save changes"}
          </button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="font-medium text-slate-700">Plan name</span>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="space-y-1 text-sm">
            <span className="font-medium text-slate-700">Trial days</span>
            <input
              type="number"
              min="0"
              value={form.trial_days}
              onChange={(e) => setForm({ ...form, trial_days: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="space-y-1 text-sm sm:col-span-2">
            <span className="font-medium text-slate-700">Description</span>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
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
              onChange={(e) => setForm({ ...form, max_employees: e.target.value })}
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
              onChange={(e) => setForm({ ...form, max_workplaces: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
            />
            Active plan
          </label>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.is_public}
              onChange={(e) => setForm({ ...form, is_public: e.target.checked })}
            />
            Publicly visible
          </label>
        </div>

        {updateMutation.isError && (
          <p className="mt-4 text-sm text-red-600">
            Could not save plan changes. Please try again.
          </p>
        )}

        {updateMutation.isSuccess && (
          <p className="mt-4 text-sm text-green-700">
            Plan updated successfully.
          </p>
        )}
      </section>
     
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-slate-900">
          Plan features
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Choose which features are included in this plan.
        </p>

        <div className="mt-4 space-y-4">
          {features.map((feature) => (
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
                  setForm({
                    ...form,
                    features: {
                      ...form.features,
                      [feature.code]: e.target.checked,
                    },
                  })
                }
                className="mt-1 h-4 w-4"
              />
            </label>
          ))}
        </div>

        <button
          type="button"
          onClick={() => updateMutation.mutate()}
          disabled={updateMutation.isPending}
          className="mt-5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
        >
          {updateMutation.isPending ? "Saving..." : "Save feature changes"}
        </button>
      </section>

 
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-slate-900">
          Pricing management
        </h2>

        <form
          className="mt-5 grid gap-4 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            createPriceMutation.mutate();
          }}
        >
          <label className="space-y-1 text-sm">
            <span className="font-medium text-slate-700">Currency</span>
            <input
              required
              maxLength={3}
              value={priceForm.currency}
              onChange={(e) =>
                setPriceForm({ ...priceForm, currency: e.target.value })
              }
              placeholder="NGN"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 uppercase"
            />
          </label>

          <label className="space-y-1 text-sm">
            <span className="font-medium text-slate-700">Amount</span>
            <input
              required
              type="number"
              min="0.01"
              step="0.01"
              value={priceForm.amount}
              onChange={(e) =>
                setPriceForm({ ...priceForm, amount: e.target.value })
              }
              placeholder="5000"
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="space-y-1 text-sm">
            <span className="font-medium text-slate-700">Billing interval</span>
            <select
              value={priceForm.billing_interval}
              onChange={(e) =>
                setPriceForm({
                  ...priceForm,
                  billing_interval: e.target.value,
                })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </label>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={
                createPriceMutation.isPending ||
                !priceForm.currency.trim() ||
                !Number.isFinite(Number(priceForm.amount)) ||
                Number(priceForm.amount) <= 0
              }
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
            >
              {createPriceMutation.isPending ? "Adding..." : "Add price"}
            </button>
          </div>
        </form>

        {createPriceMutation.isError && (
          <p className="mt-3 text-sm text-red-600">
            Could not create price. Check the currency and amount.
          </p>
        )}

        <div className="mt-6 border-t border-slate-200 pt-4">
          <h3 className="font-medium text-slate-800">Existing prices</h3>

          {pricesQuery.isPending ? (
            <p className="mt-3 text-sm text-slate-500">Loading prices...</p>
          ) : pricesQuery.isError ? (
            <p className="mt-3 text-sm text-red-600">
              Could not load prices.
            </p>
          ) : prices.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              No prices have been added to this plan.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {prices.map((price) => (
                <div
                  key={price.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4"
                >
                  <div>
                    <p className="font-medium text-slate-800">
                      {price.currency}{" "}
                      {(price.amount_minor / 100).toLocaleString()}
                    </p>
                    <p className="text-sm text-slate-500">
                      {price.billing_interval} ·{" "}
                      {price.payment_provider ?? "No provider"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {price.is_active ? "Active" : "Inactive"}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={updatePriceMutation.isPending}
                    onClick={() =>
                      updatePriceMutation.mutate({
                        priceId: price.id,
                        isActive: !price.is_active,
                      })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
                  >
                    {price.is_active ? "Deactivate" : "Activate"}
                  </button>
                </div>
              ))}
            </div>
          )}

          {updatePriceMutation.isError && (
            <p className="mt-3 text-sm text-red-600">
              Could not update price status.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
