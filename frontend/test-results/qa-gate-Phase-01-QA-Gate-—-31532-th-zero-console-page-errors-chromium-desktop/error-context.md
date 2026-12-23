# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: qa-gate.spec.ts >> Phase 01 QA Gate — Routes, Responsive, i18n, Theme & Screenshots >> all 57 application routes render with zero console/page errors
- Location: tests/qa-gate.spec.ts:96:3

# Error details

```
Error: Runtime errors across routes: console.error: Failed to load resource: the server responded with a status of 500 (Internal Server Error)

expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 3

- Array []
+ Array [
+   "console.error: Failed to load resource: the server responded with a status of 500 (Internal Server Error)",
+ ]
```

# Page snapshot

```yaml
- generic [active] [ref=f56e1]:
  - generic [ref=f56e2]:
    - status [ref=f56e3]:
      - generic [ref=f56e6]: UI Preview Mode — Displaying clearly labelled fictional demonstration fixtures. Backend API (/api/v1) is not connected in Phase 01.
    - banner [ref=f56e7]:
      - link "VKR36 by AkashaVyom Labs" [ref=f56e8] [cursor=pointer]:
        - /url: /
        - generic [ref=f56e14]:
          - generic [ref=f56e15]: VKR36
          - generic [ref=f56e16]: by AkashaVyom Labs
      - generic [ref=f56e17]:
        - combobox "Select language" [ref=f56e22]:
          - option "EN" [selected]
          - option "తెలుగు"
          - option "हिन्दी"
        - button "Switch to dark mode" [ref=f56e23] [cursor=pointer]
        - link "Back to Home" [ref=f56e26] [cursor=pointer]:
          - /url: /
    - main [ref=f56e27]:
      - generic [ref=f56e30]:
        - heading "503 — Service Unavailable" [level=1] [ref=f56e35]
        - paragraph [ref=f56e36]: The backend API or tenant database pool is temporarily unavailable.
        - link [ref=f56e37] [cursor=pointer]:
          - /url: /
          - button "Back to Home" [ref=f56e38]
  - alert [ref=f56e39]
```

# Test source

```ts
  67  | const SCREENSHOT_TARGETS = [
  68  |   { id: "UI-001-business-workspace-dashboard", route: `/workspace/${WS}/dashboard` },
  69  |   { id: "UI-002-public-homepage", route: "/" },
  70  |   { id: "UI-003-industry-solutions-agro", route: "/solutions/agro" },
  71  |   { id: "UI-004-ai-calling-agent", route: "/ai-calling" },
  72  |   { id: "UI-005-login", route: "/login" },
  73  |   { id: "UI-006-business-registration", route: "/register" },
  74  |   { id: "UI-007-business-onboarding", route: "/onboarding" },
  75  |   { id: "UI-008-workspace-selection", route: "/workspaces" },
  76  |   { id: "UI-009-platform-super-admin", route: "/platform/dashboard" },
  77  |   { id: "UI-010-products-and-inventory", route: `/workspace/${WS}/products` },
  78  |   { id: "UI-011-orders-and-billing", route: `/workspace/${WS}/orders` },
  79  |   { id: "UI-012-credit-ledger", route: `/workspace/${WS}/ledger` },
  80  |   { id: "UI-013-ai-command-centre", route: `/workspace/${WS}/ai` },
  81  |   { id: "UI-014-sarvam-calling-centre", route: `/workspace/${WS}/calling` },
  82  |   { id: "UI-015-customer-portal", route: `/customer/${WS}/dashboard` },
  83  |   { id: "UI-016-business-analytics", route: `/workspace/${WS}/analytics` },
  84  | ];
  85  | 
  86  | const VIEWPORTS = [
  87  |   { name: "mobile-360", width: 360, height: 800 },
  88  |   { name: "mobile-390", width: 390, height: 844 },
  89  |   { name: "tablet-768", width: 768, height: 1024 },
  90  |   { name: "laptop-1024", width: 1024, height: 768 },
  91  |   { name: "laptop-1366", width: 1366, height: 768 },
  92  |   { name: "desktop-1920", width: 1920, height: 1080 },
  93  | ];
  94  | 
  95  | test.describe("Phase 01 QA Gate — Routes, Responsive, i18n, Theme & Screenshots", () => {
  96  |   test("all 57 application routes render with zero console/page errors", async ({ page }) => {
  97  |     await page.route("**/api/v1/auth/me", (route) =>
  98  |       route.fulfill({
  99  |         status: 200,
  100 |         contentType: "application/json",
  101 |         body: JSON.stringify({
  102 |           success: true,
  103 |           data: {
  104 |             id: "qa-admin",
  105 |             email: "qa@vkr36.in",
  106 |             full_name: "QA User",
  107 |             status: "active",
  108 |             preferred_language: "en",
  109 |             email_verified_at: "2026-12-13T00:00:00Z",
  110 |             last_login_at: null,
  111 |             platform_roles: ["platform_super_admin"],
  112 |           },
  113 |           request_id: "pw-qa",
  114 |         }),
  115 |       })
  116 |     );
  117 |     await page.route("**/api/v1/auth/workspace-context", (route) =>
  118 |       route.fulfill({
  119 |         status: 200,
  120 |         contentType: "application/json",
  121 |         body: JSON.stringify({ success: true, data: { workspace: null }, request_id: "pw-qa-ws" }),
  122 |       })
  123 |     );
  124 |     await page.route("**/api/v1/auth/workspaces", (route) =>
  125 |       route.fulfill({
  126 |         status: 200,
  127 |         contentType: "application/json",
  128 |         body: JSON.stringify({ success: true, data: { workspaces: [] }, request_id: "pw-qa-wss" }),
  129 |       })
  130 |     );
  131 |     await page.route("**/api/v1/auth/sessions", (route) =>
  132 |       route.fulfill({
  133 |         status: 200,
  134 |         contentType: "application/json",
  135 |         body: JSON.stringify({ success: true, data: { sessions: [] }, request_id: "pw-qa-sess" }),
  136 |       })
  137 |     );
  138 |     await page.route("**/api/v1/health/live", (route) =>
  139 |       route.fulfill({
  140 |         status: 200,
  141 |         contentType: "application/json",
  142 |         body: JSON.stringify({ success: true, data: { status: "alive" }, request_id: "pw-qa-live" }),
  143 |       })
  144 |     );
  145 |     await page.route("**/api/v1/system/version", (route) =>
  146 |       route.fulfill({
  147 |         status: 200,
  148 |         contentType: "application/json",
  149 |         body: JSON.stringify({
  150 |           success: true,
  151 |           data: { name: "VKR36", version: "0.3.0", environment: "test", api_prefix: "/api/v1" },
  152 |           request_id: "pw-qa-ver",
  153 |         }),
  154 |       })
  155 |     );
  156 |     const errors: string[] = [];
  157 |     page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  158 |     page.on("console", (msg) => {
  159 |       if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  160 |     });
  161 | 
  162 |     for (const route of ALL_ROUTES) {
  163 |       const res = await page.goto(route, { waitUntil: "domcontentloaded" });
  164 |       expect(res?.status(), `HTTP status for ${route}`).toBeLessThan(400);
  165 |       await expect(page.locator("body")).toBeVisible();
  166 |     }
> 167 |     expect(errors, `Runtime errors across routes: ${errors.join(" | ")}`).toEqual([]);
      |                                                                           ^ Error: Runtime errors across routes: console.error: Failed to load resource: the server responded with a status of 500 (Internal Server Error)
  168 |   });
  169 | 
  170 |   test("responsive layout check across 6 viewports without horizontal overflow", async ({ page }) => {
  171 |     const pagesToCheck = [
  172 |       "/",
  173 |       "/login",
  174 |       `/workspace/${WS}/dashboard`,
  175 |       `/workspace/${WS}/products`,
  176 |       `/customer/${WS}/dashboard`,
  177 |     ];
  178 | 
  179 |     for (const vp of VIEWPORTS) {
  180 |       await page.setViewportSize({ width: vp.width, height: vp.height });
  181 |       for (const route of pagesToCheck) {
  182 |         await page.goto(route, { waitUntil: "domcontentloaded" });
  183 |         const overflow = await page.evaluate(() => {
  184 |           return document.documentElement.scrollWidth > document.documentElement.clientWidth;
  185 |         });
  186 |         expect(overflow, `Horizontal overflow on ${route} at ${vp.name}`).toBe(false);
  187 |       }
  188 |     }
  189 |   });
  190 | 
  191 |   test("modal dialog, localization persistence (en/te/hi), and theme persistence (light/dark)", async ({ page }) => {
  192 |     await page.route("**/api/v1/auth/me", (route) =>
  193 |       route.fulfill({
  194 |         status: 200,
  195 |         contentType: "application/json",
  196 |         body: JSON.stringify({
  197 |           success: true,
  198 |           data: {
  199 |             id: "test-user",
  200 |             email: "owner@vkr36.in",
  201 |             full_name: "Test Owner",
  202 |             status: "active",
  203 |             preferred_language: "en",
  204 |             email_verified_at: "2026-12-13T00:00:00Z",
  205 |             last_login_at: null,
  206 |             platform_roles: [],
  207 |           },
  208 |           request_id: "pw-1",
  209 |         }),
  210 |       })
  211 |     );
  212 |     await page.route("**/api/v1/auth/workspace-context", (route) =>
  213 |       route.fulfill({
  214 |         status: 200,
  215 |         contentType: "application/json",
  216 |         body: JSON.stringify({ success: true, data: { workspace: null }, request_id: "pw-2" }),
  217 |       })
  218 |     );
  219 |     // Modal test
  220 |     await page.goto(`/workspace/${WS}/products`);
  221 |     await page.getByRole("button", { name: /Add Product/i }).click();
  222 |     await expect(page.getByRole("dialog")).toBeVisible();
  223 |     await page.getByRole("button", { name: "Close dialog" }).click();
  224 |     await expect(page.getByRole("dialog")).toBeHidden();
  225 | 
  226 |     // i18n persistence test
  227 |     await page.goto("/");
  228 |     const langSelect = page.getByLabel("Select language");
  229 |     await langSelect.selectOption("te");
  230 |     await expect(page.locator("html")).toHaveAttribute("lang", "te");
  231 |     await page.reload();
  232 |     await expect(page.locator("html")).toHaveAttribute("lang", "te");
  233 | 
  234 |     await page.getByLabel("Select language").selectOption("hi");
  235 |     await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  236 |     await page.reload();
  237 |     await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  238 | 
  239 |     // Theme persistence test
  240 |     await page.getByLabel("Switch to dark mode").first().click();
  241 |     await expect(page.locator("html")).toHaveClass(/dark/);
  242 |     await page.reload();
  243 |     await expect(page.locator("html")).toHaveClass(/dark/);
  244 |   });
  245 | 
  246 |   test("capture screenshots of all 16 reference screens", async ({ page }) => {
  247 |     const outDir = path.resolve(process.cwd(), "..", "docs", "testing", "phase-01", "screenshots");
  248 |     fs.mkdirSync(outDir, { recursive: true });
  249 |     await page.setViewportSize({ width: 1366, height: 768 });
  250 | 
  251 |     for (const target of SCREENSHOT_TARGETS) {
  252 |       await page.goto(target.route, { waitUntil: "networkidle" });
  253 |       await page.screenshot({
  254 |         path: path.join(outDir, `${target.id}.png`),
  255 |         fullPage: false,
  256 |       });
  257 |     }
  258 |   });
  259 | });
  260 | 
  261 | 
```