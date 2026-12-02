
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { MeResponse } from "@/types/auth";

import {
  uploadProfileImage,
  removeProfileImage,
} from "@/services/users";

export function useUploadProfileImage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: uploadProfileImage,
  onSuccess: async (user) => {
  queryClient.setQueryData<MeResponse>(["me"], (current) =>
    current ? { ...current, user } : current,
  );

  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["employees"] }),

    queryClient.invalidateQueries({ queryKey: ["attendance", "events"] }),
    queryClient.invalidateQueries({
      queryKey: ["attendance", "me", "events"],
    }),
    queryClient.invalidateQueries({ queryKey: ["attendance", "shifts"] }),

    queryClient.invalidateQueries({ queryKey: ["tasks", "list"] }),
    queryClient.invalidateQueries({ queryKey: ["tasks", "detail"] }),
    queryClient.invalidateQueries({ queryKey: ["tasks", "comments"] }),

    queryClient.invalidateQueries({ queryKey: ["payroll"] }),
  ]);
},
  });
}

export function useRemoveProfileImage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: removeProfileImage,
   onSuccess: async (user) => {
  queryClient.setQueryData<MeResponse>(["me"], (current) =>
    current ? { ...current, user } : current,
  );

  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["employees"] }),

    queryClient.invalidateQueries({ queryKey: ["attendance", "events"] }),
    queryClient.invalidateQueries({
      queryKey: ["attendance", "me", "events"],
    }),
    queryClient.invalidateQueries({ queryKey: ["attendance", "shifts"] }),

    queryClient.invalidateQueries({ queryKey: ["tasks", "list"] }),
    queryClient.invalidateQueries({ queryKey: ["tasks", "detail"] }),
    queryClient.invalidateQueries({ queryKey: ["tasks", "comments"] }),

    queryClient.invalidateQueries({ queryKey: ["payroll"] }),
  ]);
},
  });
}
