import { test, expect } from "@playwright/test";

const ROUTES = [
  "/",
  "/solutions/agro",
  "/solutions/aqua",
  "/solutions/retail",
  "/ai-calling",
  "/login",
  "/register",
  "/onboarding",
  "/workspaces",
  "/platform/dashboard",
  "/workspace/ws-agro-guntur/dashboard",
  "/workspace/ws-agro-guntur/products",
  "/workspace/ws-agro-guntur/orders",
  "/workspace/ws-agro-guntur/ledger",
  "/workspace/ws-agro-guntur/ai",
  "/workspace/ws-agro-guntur/calling",
  "/workspace/ws-agro-guntur/analytics",
  "/customer/ws-agro-guntur/dashboard",
];

test.describe("VKR36 Phase 01 Smoke Suite", () => {
  for (const route of ROUTES) {
    test(`renders ${route} without runtime error`, async ({ page }) => {
      const response = await page.goto(route);
      expect(response?.status()).toBeLessThan(400);
      await expect(page.locator("body")).toBeVisible();
    });
  }

  test("theme toggle and language switcher work on homepage", async ({ page }) => {
    await page.goto("/");
    const langSelect = page.getByLabel("Select language");
    await langSelect.selectOption("te");
    await expect(page.locator("html")).toHaveAttribute("lang", "te");

    const themeBtn = page.getByLabel("Switch to dark mode").first();
    await themeBtn.click();
    await expect(page.locator("html")).toHaveClass(/dark/);
  });

  test("mobile viewport renders homepage menu button", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await expect(page.getByLabel("Toggle menu")).toBeVisible();
  });

  test("login form validates empty submit", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page.getByText("Enter a valid business email address")).toBeVisible();
  });
});

