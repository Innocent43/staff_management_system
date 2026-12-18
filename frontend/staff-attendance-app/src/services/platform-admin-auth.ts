
import { platformAdminApi } from "@/lib/platform-admin-api";

export type PlatformAdminLoginPayload = {
  email: string;
  password: string;
};

export type PlatformAdminMeResponse = {
  id: number;
  user_id: number;
};

type TokenResponse = {
  access_token: string;
};

export const loginPlatformAdmin = (payload: PlatformAdminLoginPayload) =>
  platformAdminApi<TokenResponse>("/platform-admin/auth/login", {
    method: "POST",
    body: payload,
  });

export const logoutPlatformAdmin = () =>
  platformAdminApi<void>("/platform-admin/auth/logout", {
    method: "POST",
  });

export const getPlatformAdminMe = () =>
  platformAdminApi<PlatformAdminMeResponse>("/platform-admin/auth/me");
