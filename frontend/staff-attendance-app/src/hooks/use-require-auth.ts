
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { ApiError } from "@/lib/api";
import { getMe } from "@/services/auth";
import { useAuthStore } from "@/store/auth-store";
import type { MeResponse } from "@/types/auth";

export function useRequireAuth() {
  const router = useRouter();
  const ready = useAuthStore((state) => state.ready);

  const [me, setMe] = useState<MeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;

    let cancelled = false;

    getMe()
      .then((user) => {
        if (!cancelled) {
          setMe(user);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;

        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
          return;
        }

        setError(
          err instanceof Error ? err.message : "Failed to load your account."
        );
      });

    return () => {
      cancelled = true;
    };
  }, [ready, router]);

  return { me, error };
}
