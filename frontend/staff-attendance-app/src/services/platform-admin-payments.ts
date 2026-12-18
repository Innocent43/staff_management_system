
import { platformAdminApi } from "@/lib/platform-admin-api";

export type ManualPaymentPayload = {
  business_id: number;
  plan_id: number;
  price_id: number;
  amount_minor: number;
  currency: string;
  bank_reference: string;
  paid_at?: string | null;
  notes?: string | null;
};

export type ManualPaymentResponse = {
  id: number;
  business_id: number;
  subscription_id: number | null;
  payment_provider: string;
  provider_payment_id: string | null;
  amount_minor: number;
  currency: string;
  status: string;
  payment_method: string | null;
  description: string | null;
  paid_at: string | null;
  created_at: string;
};

export const recordPlatformManualPayment = (
  payload: ManualPaymentPayload,
) =>
  platformAdminApi<ManualPaymentResponse>(
    "/platform-admin/payments/manual",
    {
      method: "POST",
      body: payload,
    },
  );
