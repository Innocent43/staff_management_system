
import { platformAdminApi } from "@/lib/platform-admin-api";

export type PlatformCurrencyTotal = {
  currency: string;
  amount_minor: number;
};

export type PlatformDashboardResponse = {
  businesses: {
    total: number;
    active: number;
    suspended: number;
  };
  users: {
    total: number;
    active: number;
    inactive: number;
  };
  subscriptions: {
    total: number;
    active: number;
    trialing: number;
    past_due: number;
    canceled: number;
    expired: number;
  };
  payments: {
    total: number;
    succeeded: number;
    pending: number;
    failed: number;
    refunded: number;
    totals_by_currency: PlatformCurrencyTotal[];
    today_totals_by_currency: PlatformCurrencyTotal[];
    month_totals_by_currency: PlatformCurrencyTotal[];
    year_totals_by_currency: PlatformCurrencyTotal[];
  };
};

export const getPlatformDashboard = () =>
  platformAdminApi<PlatformDashboardResponse>(
    "/platform-admin/dashboard/",
  );
