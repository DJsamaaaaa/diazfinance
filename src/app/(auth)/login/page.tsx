import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/dal";
import { LoginForm } from "@/components/auth/login-form";
import { AuthCard } from "@/components/auth/auth-card";

export const metadata = { title: "Sign in · Diaz Finance" };

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect(user.mustChangePassword ? "/change-password" : "/dashboard");

  return (
    <AuthCard title="Welcome back" description="Sign in with the credentials your administrator gave you.">
      <LoginForm />
    </AuthCard>
  );
}
