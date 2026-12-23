import { expect, test } from "@playwright/test";

test.describe("Phase 04 Onboarding, Super Admin & Workspace Access Boundaries", () => {
  const protectedPhase04Routes = [
    "/onboarding",
    "/workspaces",
    "/platform/dashboard",
    "/platform/tenants",
    "/platform/users",
    "/platform/provisioning",
    "/platform/industries",
    "/platform/database",
    "/platform/usage",
    "/platform/audit",
    "/platform/settings",
    "/workspace/agro_demo/employees",
    "/workspace/agro_demo/settings",
  ];

  for (const route of protectedPhase04Routes) {
    test(`Unauthenticated access to ${route} redirects to /login`, async ({ page }) => {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
    });
  }
});

