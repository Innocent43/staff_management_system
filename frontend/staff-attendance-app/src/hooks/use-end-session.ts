
"use client";

import { useRouter } from "next/navigation";

import { useAuthStore } from "@/store/auth-store";
import { logoutUser } from "@/services/auth";

export function useEndSession() {
  const router = useRouter();
  const logout = useAuthStore((state) => state.logout);

  async function endSession() {
    try {
      await logoutUser();
    } finally {
      logout();
      router.replace("/login");
    }
  }

  return endSession;
}
