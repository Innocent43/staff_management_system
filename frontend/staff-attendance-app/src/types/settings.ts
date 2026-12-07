
export type UpdateAccountDetailsPayload = {
  full_name?: string | null;
  phone?: string | null;
};

export type ChangePasswordPayload = {
  current_password: string;
  new_password: string;
};

export type ForgotPasswordPayload = {
  email: string;
};

export type ResetPasswordPayload = {
  token: string;
  new_password: string;
};

export type RequestEmailChangePayload = {
  new_email: string;
};

export type VerifyEmailChangePayload = {
  token: string;
};

export type ActiveSession = {
  family_id: string;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  last_used_at: string | null;
  expires_at: string;
  is_current: boolean;
};

export type MessageResponse = {
  message: string;
};
