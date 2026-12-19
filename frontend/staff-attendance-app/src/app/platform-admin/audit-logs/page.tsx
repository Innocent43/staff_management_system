
"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getPlatformAuditLogs } from "@/services/platform-admin-audit";

const PAGE_SIZE = 50;

export default function PlatformAuditLogsPage() {
  const [action, setAction] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [offset, setOffset] = useState(0);

  const {
    data: logs,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: [
      "platform-admin-audit-logs",
      action,
      dateFrom,
      dateTo,
      offset,
    ],
    queryFn: () =>
      getPlatformAuditLogs({
        action: action.trim() || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        limit: PAGE_SIZE,
        offset,
      }),
  });

  function clearFilters() {
    setAction("");
    setDateFrom("");
    setDateTo("");
    setOffset(0);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Audit logs
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review administrative and system activity across Staflo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Refresh
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Action
            </label>
            <input
              value={action}
              onChange={(event) => {
                setAction(event.target.value);
                setOffset(0);
              }}
              placeholder="Filter by action"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              From
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(event) => {
                setDateFrom(event.target.value);
                setOffset(0);
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              To
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(event) => {
                setDateTo(event.target.value);
                setOffset(0);
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={clearFilters}
              className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Clear filters
            </button>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {isLoading && (
          <p className="p-6 text-sm text-slate-500">
            Loading audit logs...
          </p>
        )}

        {isError && (
          <div className="p-6">
            <p className="text-sm text-red-600">
              Could not load audit logs.
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-2 text-sm font-medium text-blue-600"
            >
              Try again
            </button>
          </div>
        )}

        {logs && (
          <>
            {logs.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                No audit logs found.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <div key={log.id} className="p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-slate-900">
                          {log.action}
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          {log.entity_type}
                          {log.entity_id !== null &&
                            ` #${log.entity_id}`}
                        </p>
                      </div>

                      <time className="text-xs text-slate-500">
                        {new Date(log.created_at).toLocaleString()}
                      </time>
                    </div>

                    <div className="mt-3 text-xs text-slate-500">
                      Actor: {log.actor_user_id ?? "System"}
                      {" · "}
                      Log ID: {log.id}
                    </div>

                    {log.details && (
                      <details className="mt-3">
                        <summary className="cursor-pointer text-sm font-medium text-blue-600">
                          View details
                        </summary>
                        <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                          {JSON.stringify(log.details, null, 2)}
                        </pre>
                      </details>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-200 p-4">
              <p className="text-xs text-slate-500">
                Showing {logs.length} records
              </p>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={offset === 0 || isLoading}
                  onClick={() =>
                    setOffset((current) =>
                      Math.max(0, current - PAGE_SIZE),
                    )
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-40"
                >
                  Previous
                </button>

                <button
                  type="button"
                  disabled={logs.length < PAGE_SIZE || isLoading}
                  onClick={() =>
                    setOffset((current) => current + PAGE_SIZE)
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
