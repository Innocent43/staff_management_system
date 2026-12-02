
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  getFaceConsent,
  getMyFaceEnrollment,
  requestEnrollmentChallenge,
  enrollFace,
  withdrawFaceEnrollment,
  requestAttendanceChallenge,
  verifyAttendanceFace,
} from "@/services/face";

export function useFaceConsent() {
  return useQuery({
    queryKey: ["face", "consent"],
    queryFn: getFaceConsent,
    staleTime: 5 * 60 * 1000,
  });
}

export function useMyFaceEnrollment() {
  return useQuery({
    queryKey: ["face", "enrollment"],
    queryFn: getMyFaceEnrollment,
    staleTime: 60 * 1000,
  });
}

export function useEnrollmentChallenge() {
  return useMutation({
    mutationFn: requestEnrollmentChallenge,
  });
}

export function useEnrollFace() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: enrollFace,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["face", "enrollment"] });
    },
  });
}

export function useWithdrawFaceEnrollment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: withdrawFaceEnrollment,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["face", "enrollment"] });
    },
  });
}

export function useAttendanceChallenge() {
  return useMutation({
    mutationFn: requestAttendanceChallenge,
  });
}

export function useVerifyAttendanceFace() {
  return useMutation({
    mutationFn: verifyAttendanceFace,
  });
}
