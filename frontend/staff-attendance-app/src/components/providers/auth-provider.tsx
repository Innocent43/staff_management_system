
"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { refreshAccessToken } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";

export function AuthProvider({ children }: { children: ReactNode }) {
  const setReady = useAuthStore((state) => state.setReady);
  const logout = useAuthStore((state) => state.logout);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    async function restoreSession() {
      // Remove access tokens left behind by the previous implementation.
      localStorage.removeItem("access_token");

      try {
        await refreshAccessToken();
      } catch {
        logout();
      } finally {
        setReady(true);
      }
    }

    restoreSession();
  }, [setReady, logout]);

  return <>{children}</>;
}
