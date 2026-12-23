# VKR36 Frontend

**Multi-tenant Agentic AI Distribution Platform — AkashaVyom Labs**

## Stack
- Next.js (App Router), TypeScript (strict), Tailwind CSS
- Lucide React, Recharts, React Hook Form + Zod
- Lightweight EN / TE / HI localization (`src/messages/`)
- Light & Dark theme support (`src/providers/ThemeProvider.tsx`)
- Playwright smoke tests (`tests/smoke.spec.ts`)

## Local Development (i3 / 8 GB RAM Optimized)
```bash
cp .env.example .env.local
npm install
npm run dev
```

## Verification Commands
```bash
npm run typecheck
npm run lint
npm run build
npm run test:e2e
```

