"use client";

import { useRouter } from "next/navigation";

import {
  useActiveSessions,
  useRevokeSession,
  useLogoutAllDevices,
} from "@/hooks/use-security-sessions";

import { useAuthStore } from "@/store/auth-store";

import { Button } from "@/components/ui/button";

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function ActiveSessionsSettings() {
  const router = useRouter();
  const logout = useAuthStore((state) => state.logout);

  const { data: sessions, isPending, error } = useActiveSessions();

  const revokeSession = useRevokeSession();
  const logoutAll = useLogoutAllDevices();

  function handleRevokeSession(familyId: string, isCurrent: boolean) {
    revokeSession.mutate(familyId, {
      onSuccess: () => {
        if (isCurrent) {
          logout();
          router.replace("/login");
        }
      },
    });
  }

  function handleLogoutAll() {
    logoutAll.mutate(undefined, {
      onSuccess: () => {
        logout();
        router.replace("/login");
      },
    });
  }

  return (
    <section className="space-y-5 rounded-xl border border-navy-200 bg-white p-6">
      <div>
        <h2 className="text-lg font-semibold text-navy-900">
          Active sessions
        </h2>

        <p className="mt-1 text-sm text-navy-500">
          Review devices signed in to your account and end sessions you
          no longer recognize.
        </p>
      </div>

      {isPending && (
        <p className="text-sm text-navy-500">
          Loading active sessions...
        </p>
      )}

      {error && (
        <p className="text-sm text-red-600">
          Unable to load your active sessions: {error.message}
        </p>
      )}

      {sessions && sessions.length === 0 && (
        <p className="text-sm text-navy-500">
          No active sessions found.
        </p>
      )}

      {sessions && sessions.length > 0 && (
        <div className="space-y-4">
          {sessions.map((session) => (
            <div
              key={session.family_id}
              className="flex flex-col gap-3 rounded-lg border border-navy-200 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-navy-900">
                    {session.user_agent || "Unknown device"}
                  </p>

                  {session.is_current && (
                    <span className="rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-700">
                      This device
                    </span>
                  )}
                </div>

                <p className="text-sm text-navy-500">
                  IP address: {session.ip_address || "Unavailable"}
                </p>

                <p className="text-sm text-navy-500">
                  Last active:{" "}
                  {session.last_used_at
                    ? formatDate(session.last_used_at)
                    : "Unavailable"}
                </p>

                <p className="text-sm text-navy-500">
                  Expires: {formatDate(session.expires_at)}
                </p>
              </div>

              <Button
                type="button"
                variant="secondary"
                loading={revokeSession.isPending && revokeSession.variables === session.family_id}
                disabled={revokeSession.isPending || logoutAll.isPending}
                onClick={() =>
                  handleRevokeSession(
                    session.family_id,
                    session.is_current,
                  )
                }
              >
                {session.is_current ? "Sign out" : "Revoke"}
              </Button>
            </div>
          ))}
        </div>
      )}

      {revokeSession.isError && (
        <p className="text-sm text-red-600">
          {revokeSession.error.message}
        </p>
      )}

      {logoutAll.isError && (
        <p className="text-sm text-red-600">
          {logoutAll.error.message}
        </p>
      )}

      {sessions && sessions.length > 0 && (
        <div className="border-t border-navy-200 pt-4">
          <Button
            type="button"
            variant="secondary"
            loading={logoutAll.isPending}
            disabled={logoutAll.isPending || revokeSession.isPending}
            onClick={handleLogoutAll}
          >
            Sign out all devices
          </Button>
        </div>
      )}
    </section>
  );
}