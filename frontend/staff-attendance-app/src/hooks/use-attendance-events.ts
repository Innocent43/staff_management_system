import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { PROFILE_IMAGE_REFETCH_INTERVAL } from "@/lib/query-config";

import {
  listCorrections,
  listEvents,
  listMyEvents,
  listShifts,
} from "@/services/attendance";
import type {
  AttendanceListParams,
  MyEventsParams,
  ShiftParams,
} from "@/types/attendance";

export function useEvents(params: AttendanceListParams) {
  return useQuery({
    queryKey: ["attendance", "events", params],
    queryFn: () => listEvents(params),
    placeholderData: keepPreviousData,
    refetchInterval: PROFILE_IMAGE_REFETCH_INTERVAL,
refetchIntervalInBackground: false,
  });
}

export function useMyEvents(params: MyEventsParams) {
  return useQuery({
    queryKey: ["attendance", "me", "events", params],
    queryFn: () => listMyEvents(params),
    placeholderData: keepPreviousData,
    refetchInterval: PROFILE_IMAGE_REFETCH_INTERVAL,
refetchIntervalInBackground: false,
  });
}

export function useShifts(params: ShiftParams) {
  return useQuery({
    queryKey: ["attendance", "shifts", params],
    queryFn: () => listShifts(params),
    placeholderData: keepPreviousData,
    refetchInterval: PROFILE_IMAGE_REFETCH_INTERVAL,
refetchIntervalInBackground: false,
  });
}

export function useCorrections(eventId: number) {
  return useQuery({
    queryKey: ["attendance", "corrections", eventId],
    queryFn: () => listCorrections(eventId),
  });
}