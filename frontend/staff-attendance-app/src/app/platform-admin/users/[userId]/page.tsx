
"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Trash2 } from "lucide-react";

import {
  getPlatformUser,
  deletePlatformUser,
} from "@/services/platform-admin-users";

export default function PlatformAdminUserDetailPage() {
  const params = useParams<{ userId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const userId = Number(params.userId);
  const [confirmEmail, setConfirmEmail] = useState("");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["platform-admin-user", userId],
    queryFn: () => getPlatformUser(userId),
    enabled: Number.isInteger(userId) && userId > 0,
  });

  const deleteMutation = useMutation({
    mutationFn: () => deletePlatformUser(userId, confirmEmail),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["platform-admin-users"],
      });
      router.push("/platform-admin/users");
    },
  });

  if (!Number.isInteger(userId) || userId <= 0) {
    return <p className="text-sm text-red-600">Invalid user ID.</p>;
  }

  if (isLoading) {
    return <p className="py-12 text-center text-slate-500">Loading user...</p>;
  }

  if (isError || !data) {
    return <p className="py-12 text-center text-red-600">Unable to load user.</p>;
  }

  const emailMatches =
    confirmEmail.trim().toLowerCase() === data.email.toLowerCase();

  return (
    <div className="max-w-4xl space-y-6">
      <button
        onClick={() => router.push("/platform-admin/users")}
        className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft size={16} />
        Back to users
      </button>

      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          {data.full_name}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{data.email}</p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-slate-900">Account information</h2>

        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <div>
            <p className="text-xs text-slate-500">Account status</p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {data.is_active ? "Active" : "Inactive"}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">Businesses</p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {data.business_count}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">Registered</p>
            <p className="mt-1 text-sm text-slate-900">
              {new Date(data.created_at).toLocaleString()}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">Last login</p>
            <p className="mt-1 text-sm text-slate-900">
              {data.last_login_at
                ? new Date(data.last_login_at).toLocaleString()
                : "Never"}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">Last login IP</p>
            <p className="mt-1 text-sm text-slate-900">
              {data.last_login_ip || "Unavailable"}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-slate-900">Business memberships</h2>

        {data.businesses.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            This user has no business memberships.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {data.businesses.map((business) => (
              <div
                key={business.business_id}
                className="flex flex-wrap justify-between gap-3 py-4"
              >
                <div>
                  <p className="font-medium text-slate-900">
                    {business.business_name}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Joined {new Date(business.joined_at).toLocaleDateString()}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-sm text-slate-700">{business.role}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {business.membership_status}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-red-200 bg-white p-5">
        <div className="flex items-center gap-2">
          <Trash2 size={18} className="text-red-600" />
          <h2 className="font-semibold text-slate-900">Delete user</h2>
        </div>

        <p className="mt-2 text-sm text-slate-500">
          This permanently deletes the user account. Enter the user's email
          address to confirm this action.
        </p>

        <input
          type="email"
          value={confirmEmail}
          onChange={(event) => setConfirmEmail(event.target.value)}
          placeholder="Enter user's email address"
          className="mt-4 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
        />

        {deleteMutation.isError && (
          <p className="mt-2 text-sm text-red-600">
            {deleteMutation.error instanceof Error
              ? deleteMutation.error.message
              : "Unable to delete user."}
          </p>
        )}

        <button
          onClick={() => deleteMutation.mutate()}
          disabled={!emailMatches || deleteMutation.isPending}
          className="mt-4 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {deleteMutation.isPending ? "Deleting..." : "Permanently delete user"}
        </button>
      </section>
    </div>
  );
}
