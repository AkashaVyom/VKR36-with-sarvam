"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PlatformLayout } from "@/components/layouts/PlatformLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { ApiClientError } from "@/lib/api/client";
import { platformApi, type PlatformUserItem } from "@/lib/api/platform";

export default function PlatformUsersPage() {
  const [users, setUsers] = useState<PlatformUserItem[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await platformApi.listUsers();
      setUsers(res.data.users);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Failed to load users.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (u: PlatformUserItem) => {
    setBusyId(u.id);
    setErrorMsg(null);
    try {
      if (u.status === "suspended") {
        await platformApi.reactivateUser(u.id);
      } else {
        await platformApi.suspendUser(u.id);
      }
      await load();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "User status update failed.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PlatformLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Platform Users</h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Central identity directory and account suspension controls.
          </p>
        </div>
        {errorMsg && <div className="rounded border border-danger/40 bg-danger/10 p-3 text-xs text-danger">{errorMsg}</div>}
        <Card>
          <CardHeader><CardTitle>Central Users ({users.length})</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Verified</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50">
                    <td className="py-2.5 pr-3 font-medium">{u.full_name}</td>
                    <td className="py-2.5 pr-3">{u.email}</td>
                    <td className="py-2.5 pr-3"><Badge tone={u.email_verified ? "success" : "warning"}>{u.email_verified ? "Yes" : "Pending"}</Badge></td>
                    <td className="py-2.5 pr-3"><Badge tone={u.status === "active" ? "success" : "warning"}>{u.status}</Badge></td>
                    <td className="py-2.5">
                      <Button size="sm" variant="outline" disabled={busyId === u.id} onClick={() => toggle(u)}>
                        {u.status === "suspended" ? "Reactivate" : "Suspend"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </PlatformLayout>
  );
}

