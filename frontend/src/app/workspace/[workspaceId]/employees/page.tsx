"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import { MailPlus, ShieldAlert, UserCheck, UserX } from "lucide-react";
import { WorkspaceLayout } from "@/components/layouts/WorkspaceLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { roleName, statusName } from "@/config/roles";
import { ApiClientError } from "@/lib/api/client";
import { employeesApi, type EmployeeItem, type InvitationItem } from "@/lib/api/employees";

const ROLES = ["business_admin", "manager", "accountant", "employee"];

export default function EmployeesPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = use(params);
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [invitations, setInvitations] = useState<InvitationItem[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("manager");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [empRes, invRes] = await Promise.all([
        employeesApi.listEmployees(workspaceId),
        employeesApi.listInvitations(workspaceId),
      ]);
      setEmployees(empRes.data.employees);
      setInvitations(invRes.data.invitations);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "The team could not be loaded.");
    }
  }, [workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await employeesApi.createInvitation(workspaceId, { email: inviteEmail.trim(), role_code: inviteRole });
      setInviteEmail("");
      setStatusMsg("Invitation created.");
      await load();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "The invitation could not be created.");
    } finally {
      setBusy(false);
    }
  };

  const runAction = async (fn: () => Promise<unknown>, msg: string) => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await fn();
      setStatusMsg(msg);
      await load();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <WorkspaceLayout workspaceId={workspaceId}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Team</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Invite people and choose what they can do.
          </p>
        </div>

        {errorMsg && (
          <div role="alert" className="flex items-center gap-2 rounded-md bg-light-error-container p-3 text-sm text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container">
            <ShieldAlert className="h-4 w-4 shrink-0" /> {errorMsg}
          </div>
        )}
        {statusMsg && (
          <div
            role="status"
            className="rounded-md bg-light-success-container p-3 text-sm text-light-on-success-container dark:bg-dark-success-container dark:text-dark-on-success-container"
          >
            {statusMsg}
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MailPlus className="h-4 w-4 text-accent-brand" /> Invite someone
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleInvite} className="flex flex-wrap items-end gap-3">
              <div className="min-w-[220px] flex-1">
                <label htmlFor="f-email" className="mb-1.5 block text-[13px] font-medium">
                  Email *
                </label>
                <Input
                  id="f-email"
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="manager@business.in"
                />
              </div>
              <div className="w-48">
                <label htmlFor="f-role" className="mb-1.5 block text-[13px] font-medium">
                  Role
                </label>
                <select
                  id="f-role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="h-10 w-full rounded-md border border-light-surface-container-high bg-light-surface-container-lowest px-3 text-base dark:border-[#33415a] dark:bg-dark-surface-container-lowest sm:text-sm"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {roleName(r)}
                    </option>
                  ))}
                </select>
              </div>
              <Button type="submit" disabled={busy}>
                Send invitation
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Members ({employees.length})</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant">
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Name</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Email</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Role</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-[13px] font-medium">Status</th>
                  <th className="whitespace-nowrap py-2 text-[13px] font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => (
                  <tr
                    key={emp.membership_id}
                    className="border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50"
                  >
                    <td className="py-2.5 pr-4 font-medium">{emp.full_name}</td>
                    <td className="py-2.5 pr-4">{emp.email}</td>
                    <td className="py-2.5 pr-4">
                      <Badge tone="primary">{roleName(emp.role_code)}</Badge>
                    </td>
                    <td className="py-2.5 pr-4">
                      <Badge tone={emp.status === "active" ? "success" : "warning"}>{statusName(emp.status)}</Badge>
                    </td>
                    <td className="flex flex-wrap gap-1.5 py-2.5">
                      {emp.role_code !== "business_owner" && (
                        <>
                          {emp.status === "active" ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  () => employeesApi.suspendEmployee(workspaceId, emp.membership_id),
                                  "Member suspended.",
                                )
                              }
                            >
                              <UserX className="h-3.5 w-3.5" /> Suspend
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  () => employeesApi.reactivateEmployee(workspaceId, emp.membership_id),
                                  "Member reactivated.",
                                )
                              }
                            >
                              <UserCheck className="h-3.5 w-3.5" /> Reactivate
                            </Button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invitations ({invitations.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {invitations.length === 0 ? (
              <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">No invitations yet.</p>
            ) : (
              invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-light-outline-variant px-3 py-2 dark:border-dark-outline-variant"
                >
                  <div>
                    <span className="font-medium">{inv.email}</span>{" "}
                    <Badge tone="primary" className="ml-1">
                      {roleName(inv.role_code)}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      tone={inv.status === "accepted" ? "success" : inv.status === "pending" ? "warning" : "error"}
                    >
                      {inv.status}
                    </Badge>
                    {inv.status === "pending" && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            runAction(() => employeesApi.resendInvitation(workspaceId, inv.id), "Invitation resent.")
                          }
                        >
                          Resend
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() =>
                            runAction(() => employeesApi.revokeInvitation(workspaceId, inv.id), "Invitation revoked.")
                          }
                        >
                          Revoke
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </WorkspaceLayout>
  );
}
