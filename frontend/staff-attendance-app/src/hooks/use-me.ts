
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import { ApiError } from "@/lib/api";
import { getMe } from "@/services/auth";
import { useAuthStore } from "@/store/auth-store";
import { PROFILE_IMAGE_REFETCH_INTERVAL } from "@/lib/query-config";

export function useMe() {
  const router = useRouter();
  const ready = useAuthStore((state) => state.ready);

  const query = useQuery({
    queryKey: ["me"],
    queryFn: getMe,
    enabled: ready,
    staleTime: 5 * 60 * 1000,
    refetchInterval: PROFILE_IMAGE_REFETCH_INTERVAL,
    refetchIntervalInBackground: false,
  });

  useEffect(() => {
    if (
      query.isError &&
      query.error instanceof ApiError &&
      query.error.status === 401
    ) {
      const currentPath =
        window.location.pathname + window.location.search;

      const next = encodeURIComponent(currentPath);
      router.replace(`/login?next=${next}`);
    }
  }, [query.isError, query.error, router]);

  return query;
}
