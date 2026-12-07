"use client";

import { useState } from "react";

import { useRequestEmailChange } from "@/hooks/use-account-settings";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function EmailChangeSettings() {
  const requestEmailChange = useRequestEmailChange();

  const [newEmail, setNewEmail] = useState("");

  function handleSubmit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();

    requestEmailChange.mutate(
      { new_email: newEmail.trim() },
      {
        onSuccess: () => {
          setNewEmail("");
        },
      },
    );
  }

  return (
    <section className="space-y-5 rounded-xl border border-navy-200 bg-white p-6">
      <div>
        <h2 className="text-lg font-semibold text-navy-900">
          Change email address
        </h2>

        <p className="mt-1 text-sm text-navy-500">
          Request a change to your account email. You must verify the new
          address before the change takes effect.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
        <Input
          label="New email address"
          name="new_email"
          type="email"
          autoComplete="email"
          required
          value={newEmail}
          onChange={(event) => setNewEmail(event.target.value)}
        />

        {requestEmailChange.isError && (
          <p className="text-sm text-red-600">
            {requestEmailChange.error.message}
          </p>
        )}

        {requestEmailChange.isSuccess && (
          <p className="text-sm text-green-700">
            If the request was accepted, a verification link has been sent
            to the new email address. The link expires in 15 minutes.
          </p>
        )}

        <Button
          type="submit"
          loading={requestEmailChange.isPending}
          disabled={!newEmail.trim()}
        >
          Send verification email
        </Button>
      </form>
    </section>
  );
}