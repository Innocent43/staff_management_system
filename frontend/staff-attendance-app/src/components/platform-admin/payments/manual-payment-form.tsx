
"use client";

import { useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { getPlatformBusinesses } from "@/services/platform-admin-businesses";
import {
  getSubscriptionPlans,
  getSubscriptionPlanPrices,
} from "@/services/platform-admin-subscriptions";
import { recordPlatformManualPayment } from "@/services/platform-admin-payments";

function getLocalDateTime() {
  const now = new Date();
  const localTime = new Date(
    now.getTime() - now.getTimezoneOffset() * 60_000,
  );

  return localTime.toISOString().slice(0, 16);
}

function formatAmount(amountMinor: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
  }).format(amountMinor / 100);
}

export default function ManualPaymentForm() {
  const queryClient = useQueryClient();

  const [isOpen, setIsOpen] = useState(false);
  const [businessSearch, setBusinessSearch] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [planId, setPlanId] = useState("");
  const [priceId, setPriceId] = useState("");
  const [bankReference, setBankReference] = useState("");
  const [paidAt, setPaidAt] = useState(getLocalDateTime());
  const [notes, setNotes] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const businessesQuery = useQuery({
    queryKey: ["platform-admin-manual-payment-businesses", businessSearch],
    queryFn: () =>
      getPlatformBusinesses({
        search: businessSearch.trim() || undefined,
        limit: 25,
        offset: 0,
      }),
    enabled: isOpen,
  });

  const plansQuery = useQuery({
    queryKey: ["platform-admin-manual-payment-plans"],
    queryFn: getSubscriptionPlans,
    enabled: isOpen,
  });

  const pricesQuery = useQuery({
    queryKey: ["platform-admin-manual-payment-prices", planId],
    queryFn: () => getSubscriptionPlanPrices(Number(planId)),
    enabled: isOpen && Boolean(planId),
  });

  const activePlans =
    plansQuery.data?.filter((plan) => plan.is_active) ?? [];

  const activePrices =
    pricesQuery.data?.filter((price) => price.is_active) ?? [];

  const selectedPrice = activePrices.find(
    (price) => price.id === Number(priceId),
  );

  const paymentMutation = useMutation({
    mutationFn: recordPlatformManualPayment,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["platform-admin-payments"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["platform-admin-dashboard"],
        }),
      ]);

      setSuccessMessage("Manual payment recorded successfully.");
      resetForm();
      setIsOpen(false);
    },
  });

  function resetForm() {
    setBusinessSearch("");
    setBusinessId("");
    setPlanId("");
    setPriceId("");
    setBankReference("");
    setPaidAt(getLocalDateTime());
    setNotes("");
  }

  function closeModal() {
    if (paymentMutation.isPending) return;

    setIsOpen(false);
    paymentMutation.reset();
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!businessId || !planId || !priceId || !selectedPrice) {
      return;
    }

    paymentMutation.mutate({
      business_id: Number(businessId),
      plan_id: Number(planId),
      price_id: Number(priceId),
      amount_minor: selectedPrice.amount_minor,
      currency: selectedPrice.currency,
      bank_reference: bankReference.trim(),
      paid_at: new Date(paidAt).toISOString(),
      notes: notes.trim() || undefined,
    });
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setSuccessMessage("");
            paymentMutation.reset();
            setIsOpen(true);
          }}
          className="rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-gray-800"
        >
          Record Manual Payment
        </button>

        {successMessage && (
          <p className="text-sm text-green-700" role="status">
            {successMessage}
          </p>
        )}
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeModal();
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="manual-payment-title"
            className="my-auto w-full max-w-xl rounded-2xl bg-white shadow-xl"
          >
            <div className="flex items-start justify-between border-b border-gray-100 p-5">
              <div>
                <h2
                  id="manual-payment-title"
                  className="text-lg font-semibold text-gray-900"
                >
                  Record Manual Payment
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Record a payment received by the platform and activate the
                  selected subscription.
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={paymentMutation.isPending}
                aria-label="Close"
                className="rounded-lg px-2 py-1 text-xl text-gray-500 hover:bg-gray-100 disabled:opacity-50"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              <div>
                <label
                  htmlFor="manual-business-search"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  Search business
                </label>

                <input
                  id="manual-business-search"
                  type="search"
                  value={businessSearch}
                  onChange={(event) => {
                    setBusinessSearch(event.target.value);
                    setBusinessId("");
                  }}
                  placeholder="Search by business name"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-gray-500 focus:ring-2 focus:ring-gray-200"
                />

                <label
                  htmlFor="manual-business"
                  className="mb-1 mt-2 block text-xs text-gray-500"
                >
                  Select business
                </label>

                <select
                  id="manual-business"
                  value={businessId}
                  onChange={(event) => {
                    setBusinessId(event.target.value);
                  }}
                  required
                  disabled={businessesQuery.isLoading}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                >
                  <option value="">
                    {businessesQuery.isLoading
                      ? "Loading businesses..."
                      : "Choose a business"}
                  </option>

                  {businessesQuery.data?.items.map((business) => (
                    <option key={business.id} value={business.id}>
                      {business.name} (ID: {business.id})
                    </option>
                  ))}
                </select>

                {businessesQuery.isError && (
                  <p className="mt-1 text-xs text-red-600">
                    Unable to load businesses. Try again.
                  </p>
                )}

                {businessesQuery.data?.items.length === 0 && (
                  <p className="mt-1 text-xs text-gray-500">
                    No matching businesses found.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="manual-plan"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  Subscription plan
                </label>

                <select
                  id="manual-plan"
                  value={planId}
                  onChange={(event) => {
                    setPlanId(event.target.value);
                    setPriceId("");
                  }}
                  required
                  disabled={!businessId || plansQuery.isLoading}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm disabled:bg-gray-50"
                >
                  <option value="">
                    {!businessId
                      ? "Select a business first"
                      : plansQuery.isLoading
                        ? "Loading plans..."
                        : "Choose a plan"}
                  </option>

                  {activePlans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name}
                    </option>
                  ))}
                </select>

                {plansQuery.isError && (
                  <p className="mt-1 text-xs text-red-600">
                    Unable to load subscription plans.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="manual-price"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  Subscription price
                </label>

                <select
                  id="manual-price"
                  value={priceId}
                  onChange={(event) => setPriceId(event.target.value)}
                  required
                  disabled={!planId || pricesQuery.isLoading}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm disabled:bg-gray-50"
                >
                  <option value="">
                    {!planId
                      ? "Select a plan first"
                      : pricesQuery.isLoading
                        ? "Loading prices..."
                        : "Choose a price"}
                  </option>

                  {activePrices.map((price) => (
                    <option key={price.id} value={price.id}>
                      {formatAmount(price.amount_minor, price.currency)} /{" "}
                      {price.billing_interval}
                    </option>
                  ))}
                </select>

                {pricesQuery.isError && (
                  <p className="mt-1 text-xs text-red-600">
                    Unable to load prices for this plan.
                  </p>
                )}
              </div>

              {selectedPrice && (
                <div className="rounded-lg bg-gray-50 p-3">
                  <p className="text-xs text-gray-500">
                    Amount to record
                  </p>
                  <p className="mt-1 text-lg font-semibold text-gray-900">
                    {formatAmount(
                      selectedPrice.amount_minor,
                      selectedPrice.currency,
                    )}
                  </p>
                  <p className="text-xs text-gray-500">
                    {selectedPrice.billing_interval} billing
                  </p>
                </div>
              )}

              <div>
                <label
                  htmlFor="manual-reference"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  Payment reference
                </label>
                <input
                  id="manual-reference"
                  value={bankReference}
                  onChange={(event) =>
                    setBankReference(event.target.value)
                  }
                  required
                  maxLength={255}
                  placeholder="Enter transaction reference"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="manual-paid-at"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  Payment date and time
                </label>
                <input
                  id="manual-paid-at"
                  type="datetime-local"
                  value={paidAt}
                  onChange={(event) => setPaidAt(event.target.value)}
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="manual-notes"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  Notes (optional)
                </label>
                <textarea
                  id="manual-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder="Additional payment details"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                />
              </div>

              {paymentMutation.isError && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {paymentMutation.error instanceof Error
                    ? paymentMutation.error.message
                    : "Unable to record payment. Please try again."}
                </p>
              )}

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={paymentMutation.isPending}
                  className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    paymentMutation.isPending ||
                    !businessId ||
                    !planId ||
                    !priceId ||
                    !selectedPrice
                  }
                  className="rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {paymentMutation.isPending
                    ? "Recording..."
                    : "Record Payment"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
