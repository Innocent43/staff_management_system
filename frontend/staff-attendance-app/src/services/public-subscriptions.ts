import { api } from "@/lib/api";

export type SubscriptionPrice = {
  id: number;
  plan_id: number;
  currency: string;
  amount_minor: number;
  billing_interval: "monthly" | "yearly";
  is_active: boolean;
};

export type PublicSubscriptionPlan = {
  id: number;
  code: string;
  name: string;
  description: string | null;
  max_employees: number | null;
  max_workplaces: number | null;
  features: Record<string, boolean>;
  trial_days: number;
  prices: SubscriptionPrice[];
};

export const getPublicSubscriptionPlans = async (): Promise<
  PublicSubscriptionPlan[]
> => {
  return api<PublicSubscriptionPlan[]>("/subscriptions/plans");
};