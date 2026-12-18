import Link from "next/link";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to manage your team."
      footer={
        <>
          New here?{" "}
          <Link
            href="/register"
            className="font-semibold text-navy-800 hover:underline"
          >
            Register your business
          </Link>
          <Link href="/platform-admin/login"> Admin login</Link>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex justify-end">
          <Link
            href="/forgot-password"
            className="text-sm font-medium text-navy-700 hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <LoginForm />
      </div>
    </AuthShell>
  );
}