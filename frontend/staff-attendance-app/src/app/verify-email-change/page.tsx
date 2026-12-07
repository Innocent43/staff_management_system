"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { useVerifyEmailChange } from "@/hooks/use-account-settings";
import { useAuthStore } from "@/store/auth-store";

export default function VerifyEmailChangePage() {
  const router = useRouter();
  const logout = useAuthStore((state) => state.logout);

  const verifyEmailChange = useVerifyEmailChange();

  const started = useRef(false);
  const [missingToken, setMissingToken] = useState(false);

  useEffect(() => {
    // Prevent the verification request from running twice.
    if (started.current) {
      return;
    }

    started.current = true;

    // Read the token from the URL query string.
    const token = new URLSearchParams(window.location.search).get("token");

    if (!token) {
      setMissingToken(true);
      return;
    }

    // Send the token to the backend for verification.
    verifyEmailChange.mutate(
      { token },
      {
        onSuccess: () => {
          // The backend requires the user to log in again.
          logout();
          router.replace("/login");
        },
      },
    );
  }, [verifyEmailChange.mutate, logout, router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-navy-50 px-4">
      <section className="w-full max-w-md space-y-4 rounded-xl border border-navy-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-navy-900">
          Verify email address
        </h1>

        {missingToken ? (
          <p className="text-sm text-red-600">
            This verification link is missing its token. Request another
            email change from your account settings.
          </p>
        ) : verifyEmailChange.isError ? (
          <p className="text-sm text-red-600">
            {verifyEmailChange.error.message}
          </p>
        ) : verifyEmailChange.isSuccess ? (
          <p className="text-sm text-green-700">
            Email address verified. Redirecting you to log in...
          </p>
        ) : (
          <p className="text-sm text-navy-500">
            Verifying your new email address. Please wait...
          </p>
        )}
      </section>
    </main>
  );
}