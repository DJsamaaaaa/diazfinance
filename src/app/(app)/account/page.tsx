import { requireUser } from "@/lib/auth/dal";
import { PageHeader } from "@/components/common/page-header";
import { RoleBadge } from "@/components/common/status-badge";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "My account · Diaz Finance" };

export default async function AccountPage() {
  const user = await requireUser();
  const rows: [string, React.ReactNode][] = [
    ["Name", user.fullName],
    ["Username", `@${user.username}`],
    ["Email", user.email],
    ["Role", <RoleBadge key="r" role={user.role} />],
  ];

  return (
    <>
      <PageHeader title="My account" description="Your profile and sign-in security." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>Only the administrator can change these details.</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-sm">
              {rows.map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-4 border-b pb-2 last:border-0">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Change password</CardTitle>
            <CardDescription>You will stay signed in after changing it.</CardDescription>
          </CardHeader>
          <CardContent>
            <ChangePasswordForm />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
