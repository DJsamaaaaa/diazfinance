import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { AuthCard } from "@/components/auth/auth-card";

export const metadata = { title: "Reset password · Diaz Finance" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Reset your password"
      description="Enter your account email. If you cannot receive email, ask the administrator to reset it for you."
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
