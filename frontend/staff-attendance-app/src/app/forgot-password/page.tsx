"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { requestPasswordReset } from "@/services/settings";

import { AuthShell } from "@/components/auth/auth-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");

  const forgotPassword = useMutation({
    mutationFn: requestPasswordReset,
  });

  function handleSubmit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();

    forgotPassword.mutate({ email: email.trim() });
  }

  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Enter your account email address to request a password reset."
      footer={
        <>
          Remember your password?{" "}
          <Link
            href="/login"
            className="font-semibold text-navy-800 hover:underline"
          >
            Back to login
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />

        {forgotPassword.isError && (
          <p className="text-sm text-red-600">
            {forgotPassword.error.message}
          </p>
        )}

        {forgotPassword.isSuccess && (
          <p className="text-sm text-green-700">
            If an active account exists with that email address, a password
            reset link will be sent. Check your inbox.
          </p>
        )}

        <Button
          type="submit"
          className="w-full"
          loading={forgotPassword.isPending}
          disabled={!email.trim()}
        >
          Send reset link
        </Button>
      </form>
    </AuthShell>
  );
}