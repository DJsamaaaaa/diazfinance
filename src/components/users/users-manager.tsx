"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { KeyRound, MoreHorizontal, Pencil, Power, Trash2, UserPlus } from "lucide-react";
import { deleteAccountAction, setAccountActiveAction } from "@/actions/users";
import { AccountFormDialog } from "@/components/users/account-form-dialog";
import { ResetPasswordDialog } from "@/components/users/reset-password-dialog";
import { EmptyState } from "@/components/common/empty-state";
import { Initials } from "@/components/common/initials";
import { PageHeader } from "@/components/common/page-header";
import { RoleBadge, StatusBadge } from "@/components/common/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { FamilyMemberRecord, UserRecord } from "@/types/models";

type Dialog =
  | { type: "create" }
  | { type: "edit"; user: UserRecord }
  | { type: "reset"; user: UserRecord }
  | { type: "status"; user: UserRecord }
  | { type: "delete"; user: UserRecord };

export function UsersManager({
  users,
  members,
  currentUid,
}: {
  users: UserRecord[];
  members: FamilyMemberRecord[];
  currentUid: string;
}) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [pending, startTransition] = useTransition();
  const close = () => setDialog(null);
  const memberName = new Map(members.map((m) => [m.id, m.fullName]));

  function linkable(forUser?: UserRecord) {
    return members.filter((m) => !m.userId || m.id === forUser?.familyMemberId);
  }

  function run(task: () => Promise<{ ok: boolean; message?: string }>) {
    startTransition(async () => {
      const result = await task();
      if (result.ok) toast.success(result.message ?? "Done.");
      else toast.error(result.message ?? "Something went wrong.");
      close();
    });
  }

  function actionsMenu(u: UserRecord, isSelf: boolean) {
    return (
      <DropdownMenu>
                        <DropdownMenuTrigger
                          aria-label={`Actions for ${u.fullName}`}
                          className="grid size-11 place-items-center rounded-lg hover:bg-muted active:bg-muted sm:size-8"
                        >
                          <MoreHorizontal className="size-5 sm:size-4" aria-hidden />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          <DropdownMenuItem onClick={() => setDialog({ type: "edit", user: u })}>
                            <Pencil /> Edit details
                          </DropdownMenuItem>
                          {!isSelf ? (
                            <>
                              <DropdownMenuItem onClick={() => setDialog({ type: "reset", user: u })}>
                                <KeyRound /> Reset password
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => setDialog({ type: "status", user: u })}>
                                <Power /> {u.status === "active" ? "Deactivate" : "Activate"}
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => setDialog({ type: "delete", user: u })}
                              >
                                <Trash2 /> Delete account
                              </DropdownMenuItem>
                            </>
                          ) : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
    );
  }

  return (
    <>
      <PageHeader
        title="User management"
        description="Create and manage login accounts. Only administrators can create accounts."
        actions={
          <Button onClick={() => setDialog({ type: "create" })}>
            <UserPlus aria-hidden />
            Create account
          </Button>
        }
      />

      {users.length === 0 ? (
        <EmptyState
          icon={<UserPlus />}
          title="No accounts yet"
          description="Create the first family member account."
        />
      ) : (
        <>
        <ul className="grid gap-2 md:hidden">
          {users.map((u) => {
            const isSelf = u.uid === currentUid;
            return (
              <li key={u.uid} className="flex items-start gap-3 rounded-xl border bg-card p-3">
                <Initials name={u.fullName} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {u.fullName} {isSelf ? <span className="text-xs font-normal text-muted-foreground">(you)</span> : null}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">@{u.username}</p>
                  <p className="truncate text-sm text-muted-foreground">{u.email}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <RoleBadge role={u.role} />
                    <StatusBadge status={u.status} />
                    {u.mustChangePassword ? (
                      <Badge variant="outline" className="border-foreground/30 text-foreground">
                        Temp password
                      </Badge>
                    ) : null}
                  </div>
                </div>
                {actionsMenu(u, isSelf)}
              </li>
            );
          })}
        </ul>
        <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="hidden lg:table-cell">Profile</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => {
                const isSelf = u.uid === currentUid;
                return (
                  <TableRow key={u.uid}>
                    <TableCell>
                      <div className="font-medium">
                        {u.fullName} {isSelf ? <span className="text-xs text-muted-foreground">(you)</span> : null}
                      </div>
                      <div className="text-xs text-muted-foreground">@{u.username}</div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{u.email}</TableCell>
                    <TableCell>
                      <RoleBadge role={u.role} />
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground lg:table-cell">
                      {u.familyMemberId ? (memberName.get(u.familyMemberId) ?? "—") : "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={u.status} />
                        {u.mustChangePassword ? (
                          <Badge variant="outline" className="border-foreground/30 text-foreground">
                            Temp password
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      {actionsMenu(u, isSelf)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        </>
      )}

      {dialog?.type === "create" ? (
        <AccountFormDialog members={linkable()} onClose={close} />
      ) : null}
      {dialog?.type === "edit" ? (
        <AccountFormDialog user={dialog.user} members={linkable(dialog.user)} onClose={close} />
      ) : null}
      {dialog?.type === "reset" ? <ResetPasswordDialog user={dialog.user} onClose={close} /> : null}

      <AlertDialog
        open={dialog?.type === "status" || dialog?.type === "delete"}
        onOpenChange={(open) => !open && close()}
      >
        <AlertDialogContent>
          {dialog?.type === "status" ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {dialog.user.status === "active" ? "Deactivate" : "Activate"} {dialog.user.fullName}?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {dialog.user.status === "active"
                    ? "They will be signed out immediately and will not be able to sign in until you activate the account again. Their records are kept."
                    : "They will be able to sign in again with their current password."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  disabled={pending}
                  onClick={() =>
                    run(() => setAccountActiveAction(dialog.user.uid, dialog.user.status !== "active"))
                  }
                >
                  {dialog.user.status === "active" ? "Deactivate" : "Activate"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          ) : dialog?.type === "delete" ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete {dialog.user.fullName}&apos;s account?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently removes their login. Their family member profile and any income or
                  expense records they entered are kept. To block access without deleting, deactivate
                  the account instead.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={pending}
                  onClick={() => run(() => deleteAccountAction(dialog.user.uid))}
                >
                  Delete account
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          ) : null}
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
