
import { platformAdminApi } from "@/lib/platform-admin-api";

export type PlatformSetting = {
  id: number;
  key: string;
  value: Record<string, unknown>;
  description: string | null;
  updated_by_admin_id: number | null;
  created_at: string;
  updated_at: string;
};

export type SubscriptionDefaults = {
  trial_plan_code: string;
  free_plan_code: string;
};

export const getPlatformSettings = () =>
  platformAdminApi<PlatformSetting[]>(
    "/platform-admin/settings",
  );

export const updateSubscriptionDefaults = (
  value: SubscriptionDefaults,
) =>
  platformAdminApi<PlatformSetting>(
    "/platform-admin/settings/subscription_defaults",
    {
      method: "PUT",
      body: {
        value,
        description: "Default subscription plans for new businesses.",
      },
    },
  );
