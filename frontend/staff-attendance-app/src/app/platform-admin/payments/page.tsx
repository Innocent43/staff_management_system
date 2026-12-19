
"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  getPlatformPayments,
  type PlatformPayment,
} from "@/services/platform-admin-payments";
import ManualPaymentForm from "@/components/platform-admin/payments/manual-payment-form";

const PAGE_SIZE = 25;

function formatAmount(amountMinor: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
  }).format(amountMinor / 100);
}

function formatDate(value: string | null) {
  if (!value) return "—";

  return new Date(value).toLocaleString();
}

function statusStyle(status: string) {
  switch (status) {
    case "succeeded":
      return "bg-green-50 text-green-700";
    case "pending":
      return "bg-amber-50 text-amber-700";
    case "failed":
      return "bg-red-50 text-red-700";
    case "refunded":
      return "bg-purple-50 text-purple-700";
    default:
      return "bg-gray-100 text-gray-700";
  }
}

export default function PlatformPaymentsPage() {
  const [provider, setProvider] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [offset, setOffset] = useState(0);

  const paymentsQuery = useQuery({
    queryKey: [
      "platform-admin-payments",
      provider,
      paymentStatus,
      businessId,
      dateFrom,
      dateTo,
      offset,
    ],
    queryFn: () =>
      getPlatformPayments({
        payment_provider: provider || undefined,
        payment_status: paymentStatus || undefined,
        business_id: businessId ? Number(businessId) : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo
          ? `${dateTo}T23:59:59`
          : undefined,
        limit: PAGE_SIZE,
        offset,
      }),
  });

  const payments = paymentsQuery.data?.items ?? [];
  const total = paymentsQuery.data?.total ?? 0;

  function resetFilters() {
    setProvider("");
    setPaymentStatus("");
    setBusinessId("");
    setDateFrom("");
    setDateTo("");
    setOffset(0);
  }

  function changeFilter(
    setter: (value: string) => void,
    value: string,
  ) {
    setter(value);
    setOffset(0);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
     <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
  <div>
    <h1 className="text-2xl font-semibold text-gray-900">
      Payments
    </h1>
    <p className="mt-1 text-sm text-gray-500">
      Gateway transactions and manually recorded payments.
    </p>
  </div>

  <ManualPaymentForm />
</div>

      <section className="rounded-xl border border-gray-200 bg-white p-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Payment provider
            </label>
            <select
              value={provider}
              onChange={(event) =>
                changeFilter(setProvider, event.target.value)
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">All providers</option>
              <option value="paystack">Paystack</option>
              <option value="bachs">Bachs</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Payment status
            </label>
            <select
              value={paymentStatus}
              onChange={(event) =>
                changeFilter(setPaymentStatus, event.target.value)
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="succeeded">Succeeded</option>
              <option value="failed">Failed</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Business ID
            </label>
            <input
              type="number"
              min="1"
              value={businessId}
              onChange={(event) =>
                changeFilter(setBusinessId, event.target.value)
              }
              placeholder="Business ID"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              From date
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(event) =>
                changeFilter(setDateFrom, event.target.value)
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              To date
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(event) =>
                changeFilter(setDateTo, event.target.value)
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={resetFilters}
            className="text-sm font-medium text-gray-600 hover:text-gray-900"
          >
            Clear filters
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex items-center justify-between border-b border-gray-100 px-4 py-4">
          <div>
            <h2 className="font-semibold text-gray-900">
              Transaction history
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              {total} transaction{total === 1 ? "" : "s"} found
            </p>
          </div>

          <button
            type="button"
            onClick={() => paymentsQuery.refetch()}
            disabled={paymentsQuery.isFetching}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
          >
            {paymentsQuery.isFetching ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {paymentsQuery.isLoading ? (
          <p className="p-6 text-sm text-gray-500">
            Loading transactions...
          </p>
        ) : paymentsQuery.isError ? (
          <div className="p-6">
            <p className="text-sm text-red-600">
              Unable to load payment history.
            </p>
            <button
              type="button"
              onClick={() => paymentsQuery.refetch()}
              className="mt-2 text-sm font-medium text-gray-700 underline"
            >
              Try again
            </button>
          </div>
        ) : payments.length === 0 ? (
          <p className="p-8 text-center text-sm text-gray-500">
            No gateway transactions found.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Business</th>
                    <th className="px-4 py-3 font-medium">Provider</th>
                    <th className="px-4 py-3 font-medium">Reference</th>
                    <th className="px-4 py-3 font-medium">Amount</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Paid at</th>
                    <th className="px-4 py-3 font-medium">Created</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {payments.map((payment: PlatformPayment) => (
                    <tr key={payment.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">
                          {payment.business_name}
                        </p>
                        <p className="text-xs text-gray-500">
                          ID: {payment.business_id}
                        </p>
                      </td>

                      <td className="px-4 py-3 capitalize">
                        {payment.payment_provider}
                      </td>

                      <td className="max-w-48 truncate px-4 py-3 text-gray-600">
                        {payment.provider_payment_id ?? "—"}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-900">
                        {formatAmount(
                          payment.amount_minor,
                          payment.currency,
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle(payment.status)}`}
                        >
                          {payment.status}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                        {formatDate(payment.paid_at)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                        {formatDate(payment.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-gray-100 px-4 py-3">
              <p className="text-xs text-gray-500">
                Showing {offset + 1}–{Math.min(offset + payments.length, total)} of {total}
              </p>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={offset === 0}
                  onClick={() =>
                    setOffset(Math.max(0, offset - PAGE_SIZE))
                  }
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:opacity-40"
                >
                  Previous
                </button>

                <button
                  type="button"
                  disabled={offset + PAGE_SIZE >= total}
                  onClick={() => setOffset(offset + PAGE_SIZE)}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
