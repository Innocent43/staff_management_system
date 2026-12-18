
import { platformAdminApi } from "@/lib/platform-admin-api";

export type PlatformUser = {
  id: number;
  full_name: string;
  email: string;
  profile_image_key: string | null;
  is_active: boolean;
  created_at: string;
  last_login_at: string | null;
  last_login_ip: string | null;
  business_count: number;
};

export type PlatformUserBusiness = {
  business_id: number;
  business_name: string;
  role: string;
  membership_status: string;
  joined_at: string;
};

export type PlatformUserDetail = PlatformUser & {
  businesses: PlatformUserBusiness[];
};

export type PlatformUserListResponse = {
  items: PlatformUser[];
  total: number;
  limit: number;
  offset: number;
};

export type PlatformUserFilters = {
  search?: string;
  is_active?: boolean;
  limit?: number;
  offset?: number;
};

export const getPlatformUsers = (
  filters: PlatformUserFilters = {},
) => {
  const params = new URLSearchParams();

  if (filters.search) {
    params.set("search", filters.search);
  }

  if (filters.is_active !== undefined) {
    params.set("is_active", String(filters.is_active));
  }

  params.set("limit", String(filters.limit ?? 50));
  params.set("offset", String(filters.offset ?? 0));

  return platformAdminApi<PlatformUserListResponse>(
    `/platform-admin/users/?${params.toString()}`,
  );
};

export const getPlatformUser = (userId: number) =>
  platformAdminApi<PlatformUserDetail>(
    `/platform-admin/users/${userId}`,
  );

export const deactivatePlatformUser = (userId: number) =>
  platformAdminApi<void>(
    `/platform-admin/users/${userId}/deactivate`,
    { method: "POST" },
  );

export const reactivatePlatformUser = (userId: number) =>
  platformAdminApi<void>(
    `/platform-admin/users/${userId}/reactivate`,
    { method: "POST" },
  );

export const deletePlatformUser = (
  userId: number,
  confirmEmail: string,
) =>
  platformAdminApi<void>(
    `/platform-admin/users/${userId}`,
    {
      method: "DELETE",
      body: { confirm_email: confirmEmail },
    },
  );
