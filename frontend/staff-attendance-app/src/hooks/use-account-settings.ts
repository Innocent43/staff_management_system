
import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  updateAccountDetails,
  changePassword,
  requestEmailChange,
  verifyEmailChange,
} from "@/services/settings";

import type { MeResponse } from "@/types/auth";

// Updates the user's name and phone number.
export function useUpdateAccountDetails() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateAccountDetails,

    onSuccess: (user) => {
      queryClient.setQueryData<MeResponse>(["me"], (current) =>
        current ? { ...current, user } : current,
      );
    },
  });
}

// Changes the password using the current password.
export function useChangePassword() {
  return useMutation({
    mutationFn: changePassword,
  });
}

// Sends an email verification link to the requested new address.
export function useRequestEmailChange() {
  return useMutation({
    mutationFn: requestEmailChange,
  });
}

// Verifies the email change using the token from the email link.
export function useVerifyEmailChange() {
  return useMutation({
    mutationFn: verifyEmailChange,
  });
}
