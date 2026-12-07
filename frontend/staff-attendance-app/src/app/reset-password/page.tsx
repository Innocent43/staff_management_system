"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { resetPassword } from "@/services/settings";

import { AuthShell } from "@/components/auth/auth-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function ResetPasswordPage() {
  const router = useRouter();

  const started = useRef(false);

  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [validationError, setValidationError] = useState("");
  const [success, setSuccess] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");

  useEffect(() => {
    if (started.current) {
      return;
    }

    started.current = true;

    const urlToken = new URLSearchParams(window.location.search).get("token");

    if (urlToken) {
      setToken(urlToken);
    }
  }, []);

  async function handleSubmit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();

    setValidationError("");
    setServerError("");

    if (!token) {
      setServerError("The password reset link is missing its token.");
      return;
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      setValidationError(
        "Your new password must contain between 8 and 128 characters.",
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setValidationError("The passwords do not match.");
      return;
    }

    setIsSubmitting(true);

    try {
      await resetPassword({
        token,
        new_password: newPassword,
      });

      setSuccess(true);

      // The backend has revoked all existing login sessions.
      router.replace("/login");
    } catch (error) {
      setServerError(
        error instanceof Error
          ? error.message
          : "Unable to reset your password. Try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Choose a new password for your StaffTrack account."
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
          label="New password"
          name="new_password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          required
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
        />

        <Input
          label="Confirm new password"
          name="confirm_password"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />

        {validationError && (
          <p className="text-sm text-red-600">{validationError}</p>
        )}

        {serverError && (
          <p className="text-sm text-red-600">{serverError}</p>
        )}

        {success && (
          <p className="text-sm text-green-700">
            Password reset successfully. Redirecting to login...
          </p>
        )}

        <Button
          type="submit"
          className="w-full"
          loading={isSubmitting}
          disabled={!token || !newPassword || !confirmPassword || success}
        >
          Reset password
        </Button>
      </form>
    </AuthShell>
  );
}