import { test, expect } from "@playwright/test";

test.describe("VKR36 Phase 03 Authentication & Route Protection", () => {
  test("protected routes redirect unauthenticated users to /login", async ({ page }) => {
    for (const protectedPath of [
      "/workspaces",
      "/platform/dashboard",
      "/workspace/ws-agro-guntur/dashboard",
      "/customer/ws-agro-guntur/dashboard",
      "/onboarding",
    ]) {
      await page.goto(protectedPath);
      await page.waitForURL(/\/login\?next=/);
      expect(page.url()).toContain("/login?next=");
    }
  });

  test("public routes remain accessible without authentication", async ({ page }) => {
    for (const publicPath of ["/", "/solutions/agro", "/solutions/aqua", "/solutions/retail", "/ai-calling"]) {
      const res = await page.goto(publicPath);
      expect(res?.status()).toBeLessThan(400);
      expect(page.url()).not.toContain("/login");
    }
  });

  test("register page enforces 12-character passphrase policy", async ({ page }) => {
    await page.goto("/register");
    await page.getByPlaceholder("Ramesh Kumar").fill("Test User");
    await page.getByPlaceholder("owner@srilakshmiagro.in").fill("test@example.com");
    await page.getByPlaceholder("••••••••••••").first().fill("short123");
    await page.getByPlaceholder("••••••••••••").nth(1).fill("short123");
    await page.getByRole("button", { name: "Create Account" }).click();
    await expect(page.getByText("Passphrase must be at least 12 characters")).toBeVisible();
  });

  test("verify-email, forgot-password, and reset-password render POST forms", async ({ page }) => {
    await page.goto("/verify-email?token=sample-token-1234567890");
    await expect(page.getByRole("button", { name: "Confirm Email Verification" })).toBeVisible();

    await page.goto("/forgot-password");
    await expect(page.getByRole("button", { name: "Send Reset Link" })).toBeVisible();

    await page.goto("/reset-password?token=sample-token-1234567890");
    await expect(page.getByRole("button", { name: "Update Password" })).toBeVisible();
  });
});

