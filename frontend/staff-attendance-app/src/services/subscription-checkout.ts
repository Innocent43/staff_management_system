
import { api } from "@/lib/api";

export type CheckoutProvider = "paystack" | "bachs";

export type CheckoutResponse = {
  payment_id: number;
  reference: string;
  checkout_url: string;
  provider: CheckoutProvider;
};

export const createSubscriptionCheckout = (
  priceId: number,
  provider: CheckoutProvider,
) =>
  api<CheckoutResponse>("/subscriptions/checkout", {
    method: "POST",
    body: {
      price_id: priceId,
      provider,
    },
  });
