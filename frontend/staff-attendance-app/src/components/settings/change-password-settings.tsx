
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { useChangePassword } from "@/hooks/use-account-settings";
import { useAuthStore } from "@/store/auth-store";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function ChangePasswordSettings() {
  const router = useRouter();
  const logout = useAuthStore((state) => state.logout);

  const changePassword = useChangePassword();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [validationError, setValidationError] = useState("");

  function handleSubmit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError("");

    if (newPassword.length < 8) {
      setValidationError("Your new password must contain at least 8 characters.");
      return;
    }

    if (newPassword.length > 128) {
      setValidationError("Your new password cannot exceed 128 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setValidationError("The new passwords do not match.");
      return;
    }

    changePassword.mutate(
      {
        current_password: currentPassword,
        new_password: newPassword,
      },
      {
        onSuccess: () => {
          logout();
          router.replace("/login");
        },
      },
    );
  }

  return (
    <section className="space-y-5 rounded-xl border border-navy-200 bg-white p-6">
      <div>
        <h2 className="text-lg font-semibold text-navy-900">
          Change password
        </h2>

        <p className="mt-1 text-sm text-navy-500">
          Choose a new password for your account. You will need to log in again
          after changing it.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
        <Input
          label="Current password"
          name="current_password"
          type="password"
          autoComplete="current-password"
          required
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
        />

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

        {changePassword.isError && (
          <p className="text-sm text-red-600">
            {changePassword.error.message}
          </p>
        )}

        <Button
          type="submit"
          loading={changePassword.isPending}
          disabled={
            !currentPassword ||
            !newPassword ||
            !confirmPassword
          }
        >
          Change password
        </Button>
      </form>
    </section>
  );
}
