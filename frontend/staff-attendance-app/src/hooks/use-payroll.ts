import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { getSummary, listSummaries } from "@/services/payroll";
import type { PayListParams } from "@/types/payroll";

import { PROFILE_IMAGE_REFETCH_INTERVAL } from "@/lib/query-config";

export function usePaySummaries(params: PayListParams) {
  return useQuery({
    queryKey: ["payroll", "list", params],
    queryFn: () => listSummaries(params),
    placeholderData: keepPreviousData,
    refetchInterval: PROFILE_IMAGE_REFETCH_INTERVAL,
refetchIntervalInBackground: false,
  });
}

export function usePaySummary(id: number) {
  return useQuery({
    queryKey: ["payroll", "detail", id],
    queryFn: () => getSummary(id),
    refetchInterval: PROFILE_IMAGE_REFETCH_INTERVAL,
refetchIntervalInBackground: false,
  });
}