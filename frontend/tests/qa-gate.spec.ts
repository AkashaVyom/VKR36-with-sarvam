import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const WS = "ws-agro-guntur";

const ALL_ROUTES = [
  "/",
  "/solutions/agro",
  "/solutions/aqua",
  "/solutions/retail",
  "/ai-calling",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/onboarding",
  "/workspaces",
  "/platform/dashboard",
  `/workspace/${WS}/dashboard`,
  `/workspace/${WS}/products`,
  `/workspace/${WS}/inventory`,
  `/workspace/${WS}/inventory/batches`,
  `/workspace/${WS}/inventory/warehouses`,
  `/workspace/${WS}/inventory/movements`,
  `/workspace/${WS}/orders`,
  `/workspace/${WS}/orders/ai-captured`,
  `/workspace/${WS}/quotations`,
  `/workspace/${WS}/billing`,
  `/workspace/${WS}/dispatch`,
  `/workspace/${WS}/ledger`,
  `/workspace/${WS}/payments`,
  `/workspace/${WS}/credit-approvals`,
  `/workspace/${WS}/ai`,
  `/workspace/${WS}/ai/agents`,
  `/workspace/${WS}/ai/workflows`,
  `/workspace/${WS}/ai/approvals`,
  `/workspace/${WS}/ai/tools`,
  `/workspace/${WS}/ai/knowledge`,
  `/workspace/${WS}/ai/logs`,
  `/workspace/${WS}/calling`,
  `/workspace/${WS}/calling/live`,
  `/workspace/${WS}/calling/agents`,
  `/workspace/${WS}/calling/history`,
  `/workspace/${WS}/calling/scheduled`,
  `/workspace/${WS}/calling/usage`,
  `/workspace/${WS}/analytics`,
  `/workspace/${WS}/customers`,
  `/workspace/${WS}/suppliers`,
  `/workspace/${WS}/purchases`,
  `/workspace/${WS}/employees`,
  `/workspace/${WS}/notifications`,
  `/workspace/${WS}/settings`,
  `/workspace/${WS}/profile`,
  `/customer/${WS}/dashboard`,
  `/customer/${WS}/catalogue`,
  `/customer/${WS}/cart`,
  `/customer/${WS}/orders`,
  `/customer/${WS}/invoices`,
  `/customer/${WS}/payments`,
  `/customer/${WS}/support`,
  "/access-denied",
  "/service-unavailable",
];

const SCREENSHOT_TARGETS = [
  { id: "UI-001-business-workspace-dashboard", route: `/workspace/${WS}/dashboard` },
  { id: "UI-002-public-homepage", route: "/" },
  { id: "UI-003-industry-solutions-agro", route: "/solutions/agro" },
  { id: "UI-004-ai-calling-agent", route: "/ai-calling" },
  { id: "UI-005-login", route: "/login" },
  { id: "UI-006-business-registration", route: "/register" },
  { id: "UI-007-business-onboarding", route: "/onboarding" },
  { id: "UI-008-workspace-selection", route: "/workspaces" },
  { id: "UI-009-platform-super-admin", route: "/platform/dashboard" },
  { id: "UI-010-products-and-inventory", route: `/workspace/${WS}/products` },
  { id: "UI-011-orders-and-billing", route: `/workspace/${WS}/orders` },
  { id: "UI-012-credit-ledger", route: `/workspace/${WS}/ledger` },
  { id: "UI-013-ai-command-centre", route: `/workspace/${WS}/ai` },
  { id: "UI-014-sarvam-calling-centre", route: `/workspace/${WS}/calling` },
  { id: "UI-015-customer-portal", route: `/customer/${WS}/dashboard` },
  { id: "UI-016-business-analytics", route: `/workspace/${WS}/analytics` },
];

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "laptop-1024", width: 1024, height: 768 },
  { name: "laptop-1366", width: 1366, height: 768 },
  { name: "desktop-1920", width: 1920, height: 1080 },
];

test.describe("Phase 01 QA Gate — Routes, Responsive, i18n, Theme & Screenshots", () => {
  test("all 57 application routes render with zero console/page errors", async ({ page }) => {
    await page.route("**/api/v1/auth/me", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            id: "qa-admin",
            email: "qa@vkr36.in",
            full_name: "QA User",
            status: "active",
            preferred_language: "en",
            email_verified_at: "2026-12-13T00:00:00Z",
            last_login_at: null,
            platform_roles: ["platform_super_admin"],
          },
          request_id: "pw-qa",
        }),
      })
    );
    await page.route("**/api/v1/auth/workspace-context", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { workspace: null }, request_id: "pw-qa-ws" }),
      })
    );
    await page.route("**/api/v1/auth/workspaces", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { workspaces: [] }, request_id: "pw-qa-wss" }),
      })
    );
    await page.route("**/api/v1/auth/sessions", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { sessions: [] }, request_id: "pw-qa-sess" }),
      })
    );
    await page.route("**/api/v1/health/live", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { status: "alive" }, request_id: "pw-qa-live" }),
      })
    );
    await page.route("**/api/v1/system/version", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: { name: "VKR36", version: "0.3.0", environment: "test", api_prefix: "/api/v1" },
          request_id: "pw-qa-ver",
        }),
      })
    );
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });

    for (const route of ALL_ROUTES) {
      const res = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(res?.status(), `HTTP status for ${route}`).toBeLessThan(400);
      await expect(page.locator("body")).toBeVisible();
    }
    expect(errors, `Runtime errors across routes: ${errors.join(" | ")}`).toEqual([]);
  });

  test("responsive layout check across 6 viewports without horizontal overflow", async ({ page }) => {
    const pagesToCheck = [
      "/",
      "/login",
      `/workspace/${WS}/dashboard`,
      `/workspace/${WS}/products`,
      `/customer/${WS}/dashboard`,
    ];

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of pagesToCheck) {
        await page.goto(route, { waitUntil: "domcontentloaded" });
        const overflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth > document.documentElement.clientWidth;
        });
        expect(overflow, `Horizontal overflow on ${route} at ${vp.name}`).toBe(false);
      }
    }
  });

  test("modal dialog, localization persistence (en/te/hi), and theme persistence (light/dark)", async ({ page }) => {
    await page.route("**/api/v1/auth/me", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            id: "test-user",
            email: "owner@vkr36.in",
            full_name: "Test Owner",
            status: "active",
            preferred_language: "en",
            email_verified_at: "2026-12-13T00:00:00Z",
            last_login_at: null,
            platform_roles: [],
          },
          request_id: "pw-1",
        }),
      })
    );
    await page.route("**/api/v1/auth/workspace-context", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { workspace: null }, request_id: "pw-2" }),
      })
    );
    // Modal test
    await page.goto(`/workspace/${WS}/products`);
    await page.getByRole("button", { name: /Add Product/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Close dialog" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();

    // i18n persistence test
    await page.goto("/");
    const langSelect = page.getByLabel("Select language");
    await langSelect.selectOption("te");
    await expect(page.locator("html")).toHaveAttribute("lang", "te");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "te");

    await page.getByLabel("Select language").selectOption("hi");
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");

    // Theme persistence test
    await page.getByLabel("Switch to dark mode").first().click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
  });

  test("capture screenshots of all 16 reference screens", async ({ page }) => {
    const outDir = path.resolve(process.cwd(), "..", "docs", "testing", "phase-01", "screenshots");
    fs.mkdirSync(outDir, { recursive: true });
    await page.setViewportSize({ width: 1366, height: 768 });

    for (const target of SCREENSHOT_TARGETS) {
      await page.goto(target.route, { waitUntil: "networkidle" });
      await page.screenshot({
        path: path.join(outDir, `${target.id}.png`),
        fullPage: false,
      });
    }
  });
});

