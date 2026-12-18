
import { platformAdminApi } from "@/lib/platform-admin-api";

export type SubscriptionPlan = {
  id: number;
  code: string;
  name: string;
  description: string | null;
  is_active: boolean;
  is_public: boolean;
  sort_order: number;
  max_employees: number | null;
  max_workplaces: number | null;
  features: Record<string, boolean>;
  trial_days: number;
  created_at: string;
  updated_at: string;
};

export type SubscriptionPrice = {
  id: number;
  plan_id: number;
  currency: string;
  amount_minor: number;
  billing_interval: string;
  is_active: boolean;
  payment_provider: string | null;
  provider_price_id: string | null;
  created_at: string;
};

export type SubscriptionPlanPayload = {
  code: string;
  name: string;
  description?: string | null;
  is_active?: boolean;
  is_public?: boolean;
  sort_order?: number;
  max_employees?: number | null;
  max_workplaces?: number | null;
  features?: Record<string, boolean>;
  trial_days?: number;
};

export type SubscriptionPricePayload = {
  currency: string;
  amount_minor: number;
  billing_interval: string;
  payment_provider?: string | null;
  provider_price_id?: string | null;
};

export const getSubscriptionPlans = () =>
  platformAdminApi<SubscriptionPlan[]>(
    "/platform-admin/subscriptions/plans",
  );

export const getSubscriptionPlanPrices = (planId: number) =>
  platformAdminApi<SubscriptionPrice[]>(
    `/platform-admin/subscriptions/plans/${planId}/prices`,
  );

export const createSubscriptionPlan = (payload: SubscriptionPlanPayload) =>
  platformAdminApi<SubscriptionPlan>(
    "/platform-admin/subscriptions/plans",
    { method: "POST", body: payload },
  );

export const updateSubscriptionPlan = (
  planId: number,
  payload: Partial<SubscriptionPlanPayload>,
) =>
  platformAdminApi<SubscriptionPlan>(
    `/platform-admin/subscriptions/plans/${planId}`,
    { method: "PATCH", body: payload },
  );

export const createSubscriptionPrice = (
  planId: number,
  payload: SubscriptionPricePayload,
) =>
  platformAdminApi<SubscriptionPrice>(
    `/platform-admin/subscriptions/plans/${planId}/prices`,
    { method: "POST", body: payload },
  );

export const updateSubscriptionPrice = (
  priceId: number,
  payload: Partial<SubscriptionPricePayload> & {
    is_active?: boolean;
  },
) =>
  platformAdminApi<SubscriptionPrice>(
    `/platform-admin/subscriptions/prices/${priceId}`,
    { method: "PATCH", body: payload },
  );




export type SubscriptionFeature = {
  code: string;
  name: string;
  description: string;
};

export const getSubscriptionPlan = (planId: number) =>
  platformAdminApi<SubscriptionPlan>(
    `/platform-admin/subscriptions/plans/${planId}`,
  );

export const getSubscriptionFeatures = () =>
  platformAdminApi<SubscriptionFeature[]>(
    "/platform-admin/subscriptions/features",
  );