"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { LogOut, Shield, Trash2 } from "lucide-react";
import { WorkspaceLayout } from "@/components/layouts/WorkspaceLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { authApi, type AuthSessionItem } from "@/lib/api/auth";
import { ApiClientError } from "@/lib/api/client";
import { useAuth } from "@/providers/AuthProvider";

export default function ProfilePage() {
  const params = useParams<{ workspaceId: string }>();
  const router = useRouter();
  const { user, logout, logoutAll } = useAuth();
  const [sessions, setSessions] = useState<AuthSessionItem[]>([]);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadSessions = async () => {
    try {
      const res = await authApi.listSessions();
      setSessions(res.data.sessions);
    } catch {
      // ignore if unauthenticated
    }
  };

  useEffect(() => {
    void loadSessions();
  }, []);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      const res = await authApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setMsg(res.data.message);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (e2) {
      setErr(e2 instanceof ApiClientError ? e2.message : "Failed to update password.");
    }
  };

  return (
    <WorkspaceLayout workspaceId={params.workspaceId}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold sm:text-3xl">Profile and security</h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {user?.full_name} • {user?.email}
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                await logout();
                router.push("/login");
              }}
            >
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={async () => {
                await logoutAll();
                router.push("/login");
              }}
            >
              Sign out everywhere
            </Button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Change password</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-3">
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  required
                />
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password, 12 or more characters"
                  required
                />
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="New password again"
                  required
                />
                {msg && <p className="text-xs text-success">{msg}</p>}
                {err && <p className="text-xs text-error">{err}</p>}
                <Button type="submit">Change password</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-accent-brand" /> Signed-in devices ({sessions.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 rounded border border-light-outline-variant p-3 text-xs dark:border-dark-outline-variant"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono">{s.id.slice(0, 8)}</span>
                      {s.is_current && <Badge tone="success">Current</Badge>}
                    </div>
                    <p className="mt-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {s.ip_address || "Local"} • {s.user_agent_summary || "Browser session"}
                    </p>
                  </div>
                  {!s.is_current && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Revoke session"
                      onClick={async () => {
                        await authApi.revokeSession(s.id);
                        await loadSessions();
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-error" />
                    </Button>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
