
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getActiveSessions,
  revokeSession,
  logoutAllDevices,
} from "@/services/settings";

// Loads the user's active login sessions.
export function useActiveSessions() {
  return useQuery({
    queryKey: ["auth", "sessions"],
    queryFn: getActiveSessions,
  });
}

// Revokes one login session.
export function useRevokeSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: revokeSession,

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["auth", "sessions"],
      });
    },
  });
}

// Revokes every login session for the user.
export function useLogoutAllDevices() {
  return useMutation({
    mutationFn: logoutAllDevices,
  });
}
