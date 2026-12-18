
"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  PlatformAdminApiError,
  refreshPlatformAdminToken,
} from "@/lib/platform-admin-api";
import { getPlatformAdminMe } from "@/services/platform-admin-auth";
import { usePlatformAdminAuthStore } from "@/store/platform-admin-auth-store";

export function PlatformAdminGuard({
  children,
}: {
  children: ReactNode;
}) {
  const router = useRouter();
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function verifyAdmin() {
      setVerified(false);
      setError(null);

      try {
        const token = usePlatformAdminAuthStore.getState().token;

        if (!token) {
          await refreshPlatformAdminToken();
        }

        await getPlatformAdminMe();

        if (!cancelled) {
          setVerified(true);
        }
      } catch (err) {
        if (cancelled) return;

        if (
          err instanceof PlatformAdminApiError &&
          (err.status === 401 || err.status === 403)
        ) {
          router.replace("/platform-admin/login");
          return;
        }

        setError("Could not verify your administrator session. Check your connection and try again.");
      }
    }

    void verifyAdmin();

    return () => {
      cancelled = true;
    };
  }, [router, retryCount]);

  if (error) {
    return (
      <main className="mx-auto flex min-h-[60vh] w-full max-w-lg flex-col justify-center gap-5 px-5">
        <Alert>{error}</Alert>
        <Button
          onClick={() => setRetryCount((count) => count + 1)}
          className="w-full"
        >
          Try again
        </Button>
      </main>
    );
  }

  if (!verified) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center">
        <p className="text-sm font-medium text-ink-secondary">
          Verifying administrator access...
        </p>
      </main>
    );
  }

  return <>{children}</>;
}
