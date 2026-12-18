
"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, RefreshCw, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import {
  getPlatformBusinesses,
} from "@/services/platform-admin-businesses";

const PAGE_SIZE = 25;

export default function PlatformAdminBusinessesPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [offset, setOffset] = useState(0);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["platform-admin-businesses", search, status, offset],
    queryFn: () =>
      getPlatformBusinesses({
        search: search.trim() || undefined,
        is_suspended:
          status === "all" ? undefined : status === "suspended",
        limit: PAGE_SIZE,
        offset,
      }),
    staleTime: 30_000,
    retry: 1,
  });

  const totalPages = data
    ? Math.max(1, Math.ceil(data.total / PAGE_SIZE))
    : 1;

  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Businesses
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            View and manage businesses registered on Staflo.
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

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setOffset(0);
            }}
            placeholder="Search businesses..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-slate-400"
          />
        </div>

        <select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setOffset(0);
          }}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-slate-400"
        >
          <option value="all">All businesses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {isLoading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Loading businesses...
          </div>
        ) : isError ? (
          <div className="p-8 text-center">
            <p className="font-medium text-slate-900">
              Unable to load businesses
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {error instanceof Error
                ? error.message
                : "An unexpected error occurred."}
            </p>
            <button
              onClick={() => refetch()}
              className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white"
            >
              Try again
            </button>
          </div>
        ) : data && data.items.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-medium text-slate-900">
              No businesses found
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Try changing your search or status filter.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className="px-5 py-3 font-medium text-slate-500">
                      Business
                    </th>
                    <th className="px-5 py-3 font-medium text-slate-500">
                      Employees
                    </th>
                    <th className="px-5 py-3 font-medium text-slate-500">
                      Managers
                    </th>
                    <th className="px-5 py-3 font-medium text-slate-500">
                      Currency
                    </th>
                    <th className="px-5 py-3 font-medium text-slate-500">
                      Status
                    </th>
                    <th className="px-5 py-3 font-medium text-slate-500">
                      Registered
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {data?.items.map((business) => (
                    <tr
                      key={business.id}
                      className="hover:bg-slate-50"
                    >
                      <td className="px-5 py-4">
                       <Link href={`/platform-admin/businesses/${business.id}`}
  className="font-medium text-slate-900 hover:text-blue-600"
>
  {business.name}
</Link>
      <p className="mt-1 text-xs text-slate-500">
                          ID: {business.id}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {business.employee_count}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {business.manager_count}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {business.currency}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                            business.is_suspended
                              ? "bg-red-50 text-red-700"
                              : "bg-green-50 text-green-700"
                          }`}
                        >
                          {business.is_suspended ? "Suspended" : "Active"}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                        {new Date(business.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-4">
              <p className="text-sm text-slate-500">
                {data?.total ?? 0} businesses
              </p>

              <div className="flex items-center gap-3">
                <span className="text-sm text-slate-500">
                  Page {currentPage} of {totalPages}
                </span>

                <button
                  onClick={() =>
                    setOffset((previous) =>
                      Math.max(0, previous - PAGE_SIZE),
                    )
                  }
                  disabled={offset === 0 || isFetching}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft size={18} />
                </button>

                <button
                  onClick={() => setOffset((previous) => previous + PAGE_SIZE)}
                  disabled={
                    !data || offset + PAGE_SIZE >= data.total || isFetching
                  }
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
