# VKR36 Design System

## Current look: AkashaVyom Labs (December 2026)

This section replaces the colours, fonts and logo described further down, which record the first version.

- **Always navy:** the header, side menu, home page top and footer use `navy` `#050a18`. Give such an area
  `className="dark bg-navy"`, and everything inside takes its `dark:` colours on both themes.
- **Page:** light (`light-*` colours) or dark (`dark-*` colours), chosen with the moon button. All colours are in
  `frontend/tailwind.config.ts`. Text versions of blue, green, amber and red are set in `frontend/src/styles/globals.css`.
- **Main blue:** `#2563eb` for buttons and the chosen menu entry. Sky `#38bdf8` marks keyboard focus.
- **Fonts:** Space Grotesk for headings, Inter for text, JetBrains Mono for codes, Noto Sans for Telugu and Hindi.
  The files are in `frontend/src/fonts`.
- **Logo:** `PlanetMark` in `components/shared/Vkr36Logo.tsx`, and `frontend/public/logos/vkr36-logo.svg`.
- **Frames:** `AppFrame` (signed in), `PublicLayout` (website), `AuthLayout` (sign-in and messages).
- **Links that look like buttons:** use `buttonClass()` on the link. Never put a button inside a link.
- **Not built yet:** use `NotReady`. Never show a form that saves nothing outside sample data.
- **Words:** use the words a shop owner uses. Text on the website is in `src/messages` for all three languages.

---

# First version: VKR36 — Design System

**Brand:** VKR36 (*Intelligence for Every Business*) — AkashaVyom Labs  
**Source:** Extracted from Google Stitch exports (`tailwind-config` across all 16 `code.html` files)

---

## 1. Color Tokens

### Brand & Semantic Core
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `primary-brand` | `#0B1F3A` | Primary navy brand, primary buttons, headers |
| `accent-brand` | `#2563EB` | Interactive links, active states, primary CTAs |
| `light-background` | `#F8FAFC` | Default light app background |
| `success` | `#10B981` | Positive KPIs, verified/paid/in-stock badges |
| `warning` | `#F59E0B` | Pending approvals, low stock, due reminders |
| `error` | `#EF4444` | Overdue balances, critical alerts, destructive actions |

### Light Theme Surface & Text Tokens
- Surface: `#F8FAFC` (`--bg-surface`), Lowest: `#FFFFFF` (`--bg-card`), Low: `#F1F5F9`, Container: `#E2E8F0`, High: `#CBD5E1`
- Text: `#0B1C30` (`--text-primary`), Variant: `#38485D` (`--text-muted`)
- Outline: `#64748B`, Variant: `#CBD5E1`

### Dark Theme Surface & Text Tokens (`class="dark"`)
- Surface: `#091322`, Lowest: `#070E1A`, Low: `#0F1B2D`, Container: `#16243A`, High: `#213145`
- Text: `#EAF1FF`, Variant: `#9CACC5`
- Primary: `#B5C7EA`, Accent: `#618BFF`

---

## 2. Typography

Loaded via `next/font/google` with CSS variables:
- **Primary UI & Display:** `Inter` (`--font-inter`)
- **Monospace / IDs / Ledger Amounts:** `JetBrains Mono` (`--font-mono`)
- **Telugu Localization:** `Noto Sans Telugu` (`--font-telugu`)
- **Hindi Localization:** `Noto Sans Devanagari` (`--font-devanagari`)

### Type Scale
- `display-lg`: `36px / 44px` (`600`), mobile `28px / 34px`
- `headline-lg`: `24px / 30px` (`600`)
- `headline-md`: `18px / 24px` (`600`)
- `headline-sm`: `15px / 20px` (`600`)
- `body-md`: `14px / 20px` (`400`), `body-sm`: `13px / 18px` (`400`)
- `label-md`: `12px / 16px` (`500`)

---

## 3. Spacing, Radius & Motion

- **Border Radius:** `sm: 4px`, `DEFAULT: 6px`, `md: 8px`, `lg: 12px`, `xl: 16px`, `full: 9999px`
- **Spacing Scale:** `4px`, `8px`, `12px`, `16px`, `24px`, `32px`
- **Transitions:** Subtle functional transitions only (`120ms ease-out` state changes; no decorative animations or excessive gradients).

