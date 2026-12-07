
"use client";

import { useEffect, useState } from "react";

import { useMe } from "@/hooks/use-me";
import { useUpdateAccountDetails } from "@/hooks/use-account-settings";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function AccountDetailsSettings() {
  const { data: me, isPending, error } = useMe();
  const updateAccount = useUpdateAccountDetails();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  // Populate the form when the user's profile loads.
  useEffect(() => {
    if (me) {
      setFullName(me.user.full_name);
      setPhone(me.user.phone ?? "");
    }
  }, [me]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    updateAccount.mutate({
      full_name: fullName.trim(),
      phone: phone.trim() || null,
    });
  }

  if (isPending) {
    return <p className="text-sm text-navy-500">Loading account details...</p>;
  }

  if (error || !me) {
    return (
      <p className="text-sm text-red-600">
        Unable to load your account details.
      </p>
    );
  }

  return (
    <section className="space-y-5 rounded-xl border border-navy-200 bg-white p-6">
      <div>
        <h2 className="text-lg font-semibold text-navy-900">
          Personal information
        </h2>

        <p className="mt-1 text-sm text-navy-500">
          Update the personal information associated with your account.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
        <Input
          label="Full name"
          name="full_name"
          type="text"
          autoComplete="name"
          minLength={2}
          maxLength={150}
          required
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
        />

        <Input
          label="Phone number"
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={20}
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
        />

        <Input
          label="Email address"
          name="email"
          type="email"
          value={me.user.email}
          disabled
          readOnly
        />

        {updateAccount.isError && (
          <p className="text-sm text-red-600">
            {updateAccount.error.message}
          </p>
        )}

        {updateAccount.isSuccess && (
          <p className="text-sm text-green-700">
            Account details updated successfully.
          </p>
        )}

        <Button
          type="submit"
          loading={updateAccount.isPending}
          disabled={!fullName.trim()}
        >
          Save changes
        </Button>
      </form>
    </section>
  );
}
