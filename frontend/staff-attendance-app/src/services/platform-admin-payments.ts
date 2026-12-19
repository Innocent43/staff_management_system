
import { platformAdminApi } from "@/lib/platform-admin-api";

export type PlatformPayment = {
  id: number;
  business_id: number;
  business_name: string;
  payment_provider: "paystack" | "bachs";
  provider_payment_id: string | null;
  amount_minor: number;
  currency: string;
  status: string;
  payment_method: string | null;
  description: string | null;
  paid_at: string | null;
  created_at: string;
};

export type PlatformPaymentFilters = {
  payment_provider?: string;
  payment_status?: string;
  business_id?: number;
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
};

export type PlatformPaymentList = {
  items: PlatformPayment[];
  total: number;
  limit: number;
  offset: number;
};

export const getPlatformPayments = (
  filters: PlatformPaymentFilters = {},
) => {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  });

  return platformAdminApi<PlatformPaymentList>(
    `/platform-admin/payments?${params.toString()}`,
  );
};


export type ManualPaymentRecord = {
  business_id: number;
  plan_id: number;
  price_id: number;
  amount_minor: number;
  currency: string;
  bank_reference: string;
  paid_at: string;
  notes?: string;
};

export const recordPlatformManualPayment = (
  payload: ManualPaymentRecord,
) =>
  platformAdminApi(
    "/platform-admin/payments/manual",
    {
      method: "POST",
      body: payload,
    },
  );
