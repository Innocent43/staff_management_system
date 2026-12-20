
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/use-me";
import { ApiError } from "@/lib/api";
import { createSubscriptionCheckout } from "@/services/subscription-checkout";
import type { CheckoutProvider } from "@/services/subscription-checkout";

export default function SubscriptionCheckoutPage() {
  const router = useRouter();
  const { data: me, isPending, isError } = useMe();

  const [priceId, setPriceId] = useState<number | null>(null);
  const [provider, setProvider] = useState<CheckoutProvider>("paystack");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const selectedPrice = Number(params.get("price_id"));

    if (Number.isInteger(selectedPrice) && selectedPrice > 0) {
      setPriceId(selectedPrice);
    }
  }, []);

  async function handleCheckout() {
    if (!priceId || isSubmitting) return;

    setError(null);
    setIsSubmitting(true);

    try {
      const checkout = await createSubscriptionCheckout(priceId, provider);
      window.location.assign(checkout.checkout_url);
    } catch (checkoutError) {
      setError(
        checkoutError instanceof ApiError
          ? checkoutError.message
          : "Unable to start checkout. Please try again.",
      );
      setIsSubmitting(false);
    }
  }

  if (isPending || !me) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-surface px-5">
        <p className="text-sm font-medium text-ink-secondary">
          Checking your account...
        </p>
      </main>
    );
  }

  if (isError || me.role !== "owner") {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-4 px-5">
        <Alert>
          Only the business owner can manage the subscription.
        </Alert>
        <Button onClick={() => router.push("/dashboard")}>
          Return to dashboard
        </Button>
      </main>
    );
  }

  if (!priceId) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-4 px-5">
        <Alert>
          The selected subscription price is missing or invalid.
        </Alert>
        <Button onClick={() => router.push("/pricing?upgrade=1")}>
          Choose a plan
        </Button>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-4 py-12">
      <section className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">
          Staflo subscription
        </p>

        <h1 className="mt-3 text-2xl font-bold text-ink">
          Continue to payment
        </h1>

        <p className="mt-2 text-sm leading-6 text-ink-secondary">
          Your account is ready. Select a payment provider to continue with
          your subscription.
        </p>

        {error && (
          <div className="mt-5">
            <Alert>{error}</Alert>
          </div>
        )}

        <div className="mt-6 space-y-2">
          <label
            htmlFor="payment-provider"
            className="block text-sm font-medium text-ink"
          >
            Payment provider
          </label>

          <select
            id="payment-provider"
            value={provider}
            onChange={(event) =>
              setProvider(event.target.value as CheckoutProvider)
            }
            disabled={isSubmitting}
            className="min-h-12 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          >
            <option value="paystack">Paystack</option>
            <option value="bachs">Bachs</option>
          </select>
        </div>

        <Button
          type="button"
          onClick={handleCheckout}
          loading={isSubmitting}
          className="mt-6 min-h-12 w-full"
        >
          Continue to secure payment
        </Button>

        <Link
          href="/pricing?upgrade=1"
          className="mt-4 block text-center text-sm font-medium text-ink-secondary hover:text-ink"
        >
          Choose a different plan
        </Link>
      </section>
    </main>
  );
}
