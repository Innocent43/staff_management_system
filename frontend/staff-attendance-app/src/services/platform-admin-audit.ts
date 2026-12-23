
import { platformAdminApi } from "@/lib/platform-admin-api";
import type { AuditLog, AuditLogParams } from "@/types/audit";

export const getPlatformAuditLogs = (
  params: AuditLogParams = {},
) => {
  const searchParams = new URLSearchParams();

  if (params.action) searchParams.set("action", params.action);
  if (params.date_from) searchParams.set("date_from", params.date_from);
  if (params.date_to) searchParams.set("date_to", params.date_to);

  searchParams.set("limit", String(params.limit ?? 50));
  searchParams.set("offset", String(params.offset ?? 0));

  return platformAdminApi<AuditLog[]>(
    `/platform-admin/audit-logs/?${searchParams.toString()}`,
  );
};

