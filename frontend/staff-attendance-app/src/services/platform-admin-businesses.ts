
import { platformAdminApi } from "@/lib/platform-admin-api";

export type PlatformBusiness = {
  id: number;
  name: string;
  timezone: string;
  currency: string;
  is_suspended: boolean;
  suspension_reason: string | null;
  suspended_at: string | null;
  created_at: string;
  updated_at: string;
  employee_count: number;
  manager_count: number;
};

export type PlatformBusinessListResponse = {
  items: PlatformBusiness[];
  total: number;
  limit: number;
  offset: number;
};

export type PlatformBusinessFilters = {
  search?: string;
  is_suspended?: boolean;
  limit?: number;
  offset?: number;
};

export const getPlatformBusinesses = (
  filters: PlatformBusinessFilters = {},
) => {
  const params = new URLSearchParams();

  if (filters.search) {
    params.set("search", filters.search);
  }

  if (filters.is_suspended !== undefined) {
    params.set("is_suspended", String(filters.is_suspended));
  }

  params.set("limit", String(filters.limit ?? 25));
  params.set("offset", String(filters.offset ?? 0));

  return platformAdminApi<PlatformBusinessListResponse>(
    `/platform-admin/businesses/?${params.toString()}`,
  );
};




export type PlatformBusinessMember = {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  role: string;
  status: string;
  created_at: string;
};

export type PlatformBusinessDetail = PlatformBusiness & {
  members: PlatformBusinessMember[];
};

export type BusinessSuspendPayload = {
  reason: string;
};

export const getPlatformBusiness = (businessId: number) =>
  platformAdminApi<PlatformBusinessDetail>(
    `/platform-admin/businesses/${businessId}`,
  );

export const suspendPlatformBusiness = (
  businessId: number,
  reason: string,
) =>
  platformAdminApi<PlatformBusiness>(
    `/platform-admin/businesses/${businessId}/suspend`,
    {
      method: "POST",
      body: { reason },
    },
  );

export const reactivatePlatformBusiness = (businessId: number) =>
  platformAdminApi<PlatformBusiness>(
    `/platform-admin/businesses/${businessId}/reactivate`,
    {
      method: "POST",
    },
  );

export const deletePlatformBusiness = (
  businessId: number,
  confirmName: string,
) =>
  platformAdminApi<void>(
    `/platform-admin/businesses/${businessId}`,
    {
      method: "DELETE",
      body: { confirm_name: confirmName },
    },
  );

