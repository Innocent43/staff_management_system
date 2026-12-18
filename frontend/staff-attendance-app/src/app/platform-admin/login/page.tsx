
import { AuthShell } from "@/components/auth/auth-shell";
import { PlatformAdminLoginForm } from "@/components/platform-admin/platform-admin-login-form";

export default function PlatformAdminLoginPage() {
  return (
    <AuthShell
      title="Platform administration"
      subtitle="Sign in to manage the Staflo platform."
    >
      <PlatformAdminLoginForm />
    </AuthShell>
  );
}
