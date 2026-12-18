
"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { ArrowLeft, Trash2 } from "lucide-react";

import {
  getPlatformBusiness,
  suspendPlatformBusiness,
  reactivatePlatformBusiness,
  deletePlatformBusiness,
} from "@/services/platform-admin-businesses";

export default function PlatformAdminBusinessDetailPage() {
  const params = useParams<{ businessId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const businessId = Number(params.businessId);

  const [suspensionReason, setSuspensionReason] = useState("");
  const [confirmName, setConfirmName] = useState("");

  const {
    data,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["platform-admin-business", businessId],
    queryFn: () => getPlatformBusiness(businessId),
    enabled: Number.isInteger(businessId) && businessId > 0,
  });

  const refreshBusinessData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["platform-admin-business", businessId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["platform-admin-businesses"],
      }),
    ]);
  };

  const suspensionMutation = useMutation({
    mutationFn: () =>
      suspendPlatformBusiness(businessId, suspensionReason.trim()),
    onSuccess: refreshBusinessData,
  });

  const reactivationMutation = useMutation({
    mutationFn: () => reactivatePlatformBusiness(businessId),
    onSuccess: refreshBusinessData,
  });

  const deleteMutation = useMutation({
    mutationFn: () => deletePlatformBusiness(businessId, confirmName.trim()),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["platform-admin-businesses"],
      });
      router.push("/platform-admin/businesses");
    },
  });

  if (!Number.isInteger(businessId) || businessId <= 0) {
    return <p className="text-sm text-red-600">Invalid business ID.</p>;
  }

  if (isLoading) {
    return (
      <p className="py-12 text-center text-slate-500">
        Loading business...
      </p>
    );
  }

  if (isError || !data) {
    return (
      <div className="py-12 text-center">
        <p className="text-red-600">Unable to load business.</p>
        <p className="mt-1 text-sm text-slate-500">
          {error instanceof Error ? error.message : ""}
        </p>
      </div>
    );
  }

  const nameMatches =
    confirmName.trim().toLowerCase() === data.name.toLowerCase();

  const isMutating =
    suspensionMutation.isPending ||
    reactivationMutation.isPending ||
    deleteMutation.isPending;

  const mutationError =
    suspensionMutation.error ||
    reactivationMutation.error ||
    deleteMutation.error;

  return (
    <div className="max-w-5xl space-y-6">
      <button
        onClick={() => router.push("/platform-admin/businesses")}
        className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft size={16} />
        Back to businesses
      </button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            {data.name}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Business ID: {data.id}
          </p>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            data.is_suspended
              ? "bg-red-50 text-red-700"
              : "bg-green-50 text-green-700"
          }`}
        >
          {data.is_suspended ? "Suspended" : "Active"}
        </span>
      </div>

      {mutationError && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {mutationError instanceof Error
            ? mutationError.message
            : "The requested operation failed."}
        </p>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-slate-900">
          Business information
        </h2>

        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500">Currency</p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {data.currency}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">Timezone</p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {data.timezone}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">Employees</p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {data.employee_count}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">Managers</p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {data.manager_count}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">Registered</p>
            <p className="mt-1 text-sm text-slate-900">
              {new Date(data.created_at).toLocaleString()}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">Last updated</p>
            <p className="mt-1 text-sm text-slate-900">
              {new Date(data.updated_at).toLocaleString()}
            </p>
          </div>
        </div>
      </section>

      {data.is_suspended && (
        <section className="rounded-xl border border-red-200 bg-red-50 p-5">
          <h2 className="font-semibold text-red-800">
            Suspension information
          </h2>
          <p className="mt-2 text-sm text-red-700">
            Reason: {data.suspension_reason || "No reason provided"}
          </p>
          {data.suspended_at && (
            <p className="mt-1 text-xs text-red-600">
              Suspended: {new Date(data.suspended_at).toLocaleString()}
            </p>
          )}
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-slate-900">
          Business members
        </h2>

        {data.members.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            No members found.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-4 py-3 font-medium text-slate-500">
                    Member
                  </th>
                  <th className="px-4 py-3 font-medium text-slate-500">
                    Role
                  </th>
                  <th className="px-4 py-3 font-medium text-slate-500">
                    Membership
                  </th>
                  <th className="px-4 py-3 font-medium text-slate-500">
                    Joined
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.members.map((member) => (
                  <tr key={member.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {member.full_name}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {member.email}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {member.role}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {member.status}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                      {new Date(member.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-slate-900">
          {data.is_suspended ? "Reactivate business" : "Suspend business"}
        </h2>

        {data.is_suspended ? (
          <div>
            <p className="mt-2 text-sm text-slate-500">
              Restore this business's access to Staflo.
            </p>
            <button
              onClick={() => {
                if (window.confirm("Reactivate this business?")) {
                  reactivationMutation.mutate();
                }
              }}
              disabled={isMutating}
              className="mt-4 rounded-lg bg-green-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-green-800 disabled:opacity-50"
            >
              {reactivationMutation.isPending
                ? "Reactivating..."
                : "Reactivate business"}
            </button>
          </div>
        ) : (
          <div>
            <p className="mt-2 text-sm text-slate-500">
              Suspend access to this business. Provide a reason for the action.
            </p>
            <textarea
              value={suspensionReason}
              onChange={(event) => setSuspensionReason(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Reason for suspension..."
              className="mt-4 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
            />
            <button
              onClick={() => {
                if (window.confirm("Suspend this business?")) {
                  suspensionMutation.mutate();
                }
              }}
              disabled={
                isMutating || suspensionReason.trim().length < 3
              }
              className="mt-3 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              {suspensionMutation.isPending
                ? "Suspending..."
                : "Suspend business"}
            </button>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-red-200 bg-white p-5">
        <div className="flex items-center gap-2">
          <Trash2 size={18} className="text-red-600" />
          <h2 className="font-semibold text-slate-900">
            Delete business
          </h2>
        </div>

        <p className="mt-2 text-sm text-slate-500">
          This permanently deletes the business. Enter its exact name to
          confirm this action.
        </p>

        <input
          value={confirmName}
          onChange={(event) => setConfirmName(event.target.value)}
          placeholder="Enter business name"
          className="mt-4 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
        />

        <button
          onClick={() => {
            if (window.confirm(`Permanently delete ${data.name}?`)) {
              deleteMutation.mutate();
            }
          }}
          disabled={!nameMatches || isMutating}
          className="mt-4 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {deleteMutation.isPending
            ? "Deleting..."
            : "Permanently delete business"}
        </button>
      </section>
    </div>
  );
}
