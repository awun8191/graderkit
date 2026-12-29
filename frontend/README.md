# GraderKit frontend

Next.js 16.5 (App Router), React 19.3, TypeScript 5.9 and Tailwind CSS 4.3.

## Commands

```bash
npm install
npm run dev          # http://localhost:3000
npm run build
npm run start
npm run lint
npm run typecheck
npm run gen:api      # types from docs/openapi.yaml into src/lib/api/schema.d.ts
```

The browser calls `/api/v1/*` on this origin. The route handler
`src/app/api/v1/[...path]/route.ts` forwards those calls to `GRADERKIT_API_URL`
(default `http://localhost:8000`).

## Layout

The target layout is in `docs/plan.md` section 4. The current files are the
foundation: tokens, fonts, providers, the proxy route and the spec page.

```
src/
  app/                    routes, layout, tokens (globals.css), proxy route
  components/app/         application shell parts
  components/ui/          design system primitives
  features/               one folder for each domain: vault, providers,
                          projects, datasets, evaluators, runs, ratings
  lib/                    API client, query keys, formatters
```

## Rules

- Use the tokens in `globals.css`. Do not put hex values in components.
- Read `docs/design-guide.md` before you add a component or a page.
- Server data goes in TanStack Query. URL state goes in `nuqs`. Form state
  goes in React Hook Form and Zod.
- All server calls use the typed client from `schema.d.ts`.
- Every table needs loading, empty and error states.
- All UI copy uses ASD-STE100 and sentence case, except the uppercase mono
  labels.
