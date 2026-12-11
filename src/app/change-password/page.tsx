import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/dal";
import { logoutAction } from "@/actions/auth";
import { AuthShell } from "@/components/auth/auth-shell";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/components/auth/auth-card";

export const metadata = { title: "Choose a new password · Diaz Finance" };

export default async function ChangePasswordPage() {
  const user = await requireUser({ allowPasswordChange: true });
  if (!user.mustChangePassword) redirect("/account");

  return (
    <AuthShell>
      <AuthCard
        title="Choose a new password"
        description={`Hi ${user.fullName.split(" ")[0]}, your administrator gave you a temporary password. Set your own to continue.`}
      >
        <div className="grid gap-4">
          <ChangePasswordForm />
          <form action={logoutAction}>
            <Button type="submit" variant="ghost" className="w-full">
              Sign out
            </Button>
          </form>
        </div>
      </AuthCard>
    </AuthShell>
  );
}
