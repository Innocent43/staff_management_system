
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PlatformAdminApiError } from "@/lib/platform-admin-api";
import {
  loginSchema,
  type LoginFormValues,
} from "@/components/schemas/auth";
import { loginPlatformAdmin } from "@/services/platform-admin-auth";
import { usePlatformAdminAuthStore } from "@/store/platform-admin-auth-store";

export function PlatformAdminLoginForm() {
  const router = useRouter();
  const setToken = usePlatformAdminAuthStore((state) => state.setToken);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(values: LoginFormValues) {
    setServerError(null);

    try {
      const { access_token } = await loginPlatformAdmin(values);
      setToken(access_token);
      router.push("/platform-admin");
    } catch (error) {
      setServerError(
        error instanceof PlatformAdminApiError
          ? error.message
          : "Something went wrong. Please try again.",
      );
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      {serverError && <Alert>{serverError}</Alert>}

      <Input
        label="Admin email"
        type="email"
        autoComplete="username"
        error={errors.email?.message}
        {...register("email")}
      />

      <Input
        label="Password"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />

      <Button type="submit" loading={isSubmitting} className="w-full">
        Admin sign in
      </Button>
    </form>
  );
}
