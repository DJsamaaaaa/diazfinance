"use client";

import { useState } from "react";
import { Pencil, UserPlus, Users } from "lucide-react";
import { FamilyMemberDialog } from "@/components/family/family-member-dialog";
import { EmptyState } from "@/components/common/empty-state";
import { Initials } from "@/components/common/initials";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { FamilyMemberRecord } from "@/types/models";

export function FamilyMembersManager({
  members,
  canManage,
}: {
  members: FamilyMemberRecord[];
  canManage: boolean;
}) {
  const [dialog, setDialog] = useState<{ member?: FamilyMemberRecord } | null>(null);
  const close = () => setDialog(null);

  return (
    <>
      <PageHeader
        title="Family members"
        description="Everyone in the household whose income and expenses are tracked."
        actions={
          canManage ? (
            <Button onClick={() => setDialog({})}>
              <UserPlus aria-hidden />
              Add member
            </Button>
          ) : null
        }
      />

      {members.length === 0 ? (
        <EmptyState
          icon={<Users />}
          title="No family members yet"
          description={canManage ? "Add the people in your household to get started." : "The administrator has not added anyone yet."}
          action={
            canManage ? (
              <Button onClick={() => setDialog({})}>
                <UserPlus aria-hidden /> Add member
              </Button>
            ) : null
          }
        />
      ) : (
        <>
        <ul className="grid gap-2 md:hidden">
          {members.map((m) => (
            <li key={m.id} className="flex items-start gap-3 rounded-xl border bg-card p-3">
              <Initials name={m.fullName} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{m.fullName}</p>
                <p className="text-sm text-muted-foreground">{m.relationship}</p>
                {m.phone || m.email ? (
                  <p className="truncate text-sm text-muted-foreground">{[m.phone, m.email].filter(Boolean).join(" · ")}</p>
                ) : null}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={m.status} />
                  {m.userId ? (
                    <Badge variant="outline" className="border-positive/30 text-positive">
                      Has login
                    </Badge>
                  ) : (
                    <span className="text-xs text-muted-foreground">No login</span>
                  )}
                </div>
              </div>
              {canManage ? (
                <Button variant="ghost" size="icon" aria-label={`Edit ${m.fullName}`} onClick={() => setDialog({ member: m })}>
                  <Pencil aria-hidden />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Relationship</TableHead>
                <TableHead className="hidden md:table-cell">Contact</TableHead>
                <TableHead>Login</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden lg:table-cell">Added</TableHead>
                {canManage ? (
                  <TableHead className="w-12">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium">{m.fullName}</TableCell>
                  <TableCell className="text-muted-foreground">{m.relationship}</TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {[m.phone, m.email].filter(Boolean).join(" · ") || "—"}
                  </TableCell>
                  <TableCell>
                    {m.userId ? (
                      <Badge variant="outline" className="border-positive/30 text-positive">
                        Has login
                      </Badge>
                    ) : (
                      <span className="text-sm text-muted-foreground">No login</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={m.status} />
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">
                    {new Date(m.createdAt).toLocaleDateString("en-PH", { dateStyle: "medium" })}
                  </TableCell>
                  {canManage ? (
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Edit ${m.fullName}`}
                        onClick={() => setDialog({ member: m })}
                      >
                        <Pencil aria-hidden />
                      </Button>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        </>
      )}

      {dialog ? <FamilyMemberDialog member={dialog.member} onClose={close} /> : null}
    </>
  );
}
