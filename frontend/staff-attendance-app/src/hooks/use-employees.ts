import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { getEmployee, listEmployees } from "@/services/employees";
import type { EmployeeListParams } from "@/types/employee";

import { PROFILE_IMAGE_REFETCH_INTERVAL } from "@/lib/query-config";

export function useEmployees(params: EmployeeListParams) {
  return useQuery({
    queryKey: ["employees", "list", params],
    queryFn: () => listEmployees(params),
    placeholderData: keepPreviousData,
    refetchInterval: PROFILE_IMAGE_REFETCH_INTERVAL,
    refetchIntervalInBackground: false,
  });
}

export function useEmployee(id: number) {
  return useQuery({
    queryKey: ["employees", "detail", id],
    queryFn: () => getEmployee(id),
    refetchInterval: PROFILE_IMAGE_REFETCH_INTERVAL,
    refetchIntervalInBackground: false,
  });
}