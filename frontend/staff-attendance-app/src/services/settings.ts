
import { api } from "@/lib/api";
import type {
  ActiveSession,
  ChangePasswordPayload,
  ForgotPasswordPayload,
  MessageResponse,
  RequestEmailChangePayload,
  ResetPasswordPayload,
  UpdateAccountDetailsPayload,
  VerifyEmailChangePayload,
} from "@/types/settings";
import type { User } from "@/types/auth";

export const updateAccountDetails = (payload: UpdateAccountDetailsPayload) =>
  api<User>("/auth/account-details", {
    method: "PATCH",
    body: payload,
  });

export const changePassword = (payload: ChangePasswordPayload) =>
  api<MessageResponse>("/auth/change-password", {
    method: "POST",
    body: payload,
  });

export const requestPasswordReset = (payload: ForgotPasswordPayload) =>
  api<MessageResponse>("/auth/forgot-password", {
    method: "POST",
    body: payload,
  });

export const resetPassword = (payload: ResetPasswordPayload) =>
  api<MessageResponse>("/auth/reset-password", {
    method: "POST",
    body: payload,
  });

export const requestEmailChange = (payload: RequestEmailChangePayload) =>
  api<MessageResponse>("/auth/request-email-change", {
    method: "POST",
    body: payload,
  });

export const verifyEmailChange = (payload: VerifyEmailChangePayload) =>
  api<MessageResponse>("/auth/verify-email-change", {
    method: "POST",
    body: payload,
  });

export const getActiveSessions = () =>
  api<ActiveSession[]>("/auth/sessions");

export const revokeSession = (familyId: string) =>
  api<MessageResponse>(`/auth/sessions/${familyId}`, {
    method: "DELETE",
  });

export const logoutAllDevices = () =>
  api<MessageResponse>("/auth/logout-all", {
    method: "POST",
  });
