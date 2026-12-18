
"use client";

import { useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import {
  getPlatformUsers,
  deactivatePlatformUser,
  reactivatePlatformUser,
} from "@/services/platform-admin-users";

import Link from "next/link";

const PAGE_SIZE = 50;

export default function PlatformAdminUsersPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [offset, setOffset] = useState(0);

  const queryClient = useQueryClient();

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["platform-admin-users", search, status, offset],
    queryFn: () =>
      getPlatformUsers({
        search: search.trim() || undefined,
        is_active:
          status === "all" ? undefined : status === "active",
        limit: PAGE_SIZE,
        offset,
      }),
    staleTime: 30_000,
    retry: 1,
  });

  const statusMutation = useMutation({
    mutationFn: ({
      userId,
      activate,
    }: {
      userId: number;
      activate: boolean;
    }) =>
      activate
        ? reactivatePlatformUser(userId)
        : deactivatePlatformUser(userId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["platform-admin-users"],
      });
    },
  });

  const totalPages = data
    ? Math.max(1, Math.ceil(data.total / PAGE_SIZE))
    : 1;

  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;

  function handleStatusChange(userId: number, activate: boolean) {
    const action = activate ? "reactivate" : "deactivate";

    if (!window.confirm(`Are you sure you want to ${action} this user?`)) {
      return;
    }

    statusMutation.mutate({ userId, activate });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Users
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            View and manage user accounts across Staflo.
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
            placeholder="Search by name or email..."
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
          <option value="all">All users</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {statusMutation.isError && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {statusMutation.error instanceof Error
            ? statusMutation.error.message
            : "Unable to update user status."}
        </p>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {isLoading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Loading users...
          </div>
        ) : isError ? (
          <div className="p-8 text-center">
            <p className="font-medium text-slate-900">
              Unable to load users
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
              No users found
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
                      User
                    </th>
                    <th className="px-5 py-3 font-medium text-slate-500">
                      Businesses
                    </th>
                    <th className="px-5 py-3 font-medium text-slate-500">
                      Last login
                    </th>
                    <th className="px-5 py-3 font-medium text-slate-500">
                      Status
                    </th>
                    <th className="px-5 py-3 font-medium text-slate-500">
                      Registered
                    </th>
                    <th className="px-5 py-3 text-right font-medium text-slate-500">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {data?.items.map((user) => (
                    <tr key={user.id} className="hover:bg-slate-50">
                      <td className="px-5 py-4">
                       <Link href={`/platform-admin/users/${user.id}`}
  className="font-medium text-slate-900 hover:text-blue-600"
>
  {user.full_name}
</Link>
        <p className="mt-1 text-xs text-slate-500">
                          {user.email}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {user.business_count}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                        {user.last_login_at
                          ? new Date(user.last_login_at).toLocaleDateString()
                          : "Never"}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                            user.is_active
                              ? "bg-green-50 text-green-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {user.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                        {new Date(user.created_at).toLocaleDateString()}
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={() =>
                            handleStatusChange(user.id, !user.is_active)
                          }
                          disabled={statusMutation.isPending}
                          className={`text-sm font-medium disabled:opacity-50 ${
                            user.is_active
                              ? "text-red-600 hover:text-red-700"
                              : "text-green-700 hover:text-green-800"
                          }`}
                        >
                          {statusMutation.isPending
                            ? "Updating..."
                            : user.is_active
                              ? "Deactivate"
                              : "Reactivate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-4">
              <p className="text-sm text-slate-500">
                {data?.total ?? 0} users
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
                  aria-label="Previous page"
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft size={18} />
                </button>

                <button
                  onClick={() => setOffset((previous) => previous + PAGE_SIZE)}
                  disabled={
                    !data ||
                    offset + PAGE_SIZE >= data.total ||
                    isFetching
                  }
                  aria-label="Next page"
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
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
