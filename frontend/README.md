# GraderKit frontend

Next.js 16.5 (App Router), React 19.3, TypeScript 5.9 and Tailwind CSS 4.3.

## Commands

Run with Node 24. Use `npm ci` so the installed packages match the lockfile.

```bash
npm ci
npm run dev          # http://localhost:3000
npm run build
npm run start        # prints a standalone-output warning; the server still starts
npm run lint
npm run typecheck
npm run gen:api      # types from docs/openapi.yaml into src/lib/api/schema.d.ts
```

The browser calls `/api/v1/*` on this origin. The route handler
`src/app/api/v1/[...path]/route.ts` forwards those calls to `GRADERKIT_API_URL`
(default `http://localhost:8000`).

## Development mocks

The app ships with one development mock layer in `src/lib/mocks/`. It returns
realistic fixtures for every endpoint in `docs/openapi.yaml`, including
mutations, so the full UI works before the backend routes exist.

The switch is `NEXT_PUBLIC_USE_MOCKS`, and it is off by default:

```bash
NEXT_PUBLIC_USE_MOCKS=1 npm run dev
# or a production build that uses the mocks
NEXT_PUBLIC_USE_MOCKS=1 npm run build && npm run start
```

The value is read at build time for client bundles, so rebuild after you change
it. When the switch is off, the typed client calls the real `/api/v1` proxy with
no mock code in the request path. The mock state starts with a demo workspace:
an unlocked vault, three keys, three projects, datasets, evaluators, runs and
human ratings. The passphrase for the demo vault is `graderkit-demo`. Mock
state lives in memory and resets when the page reloads.

## Layout

The target layout is in `docs/plan.md` section 4.

```
src/
  app/                    routes, layout, tokens (globals.css), proxy route
  components/app/         application shell parts and page header
  components/ui/          design system primitives
  features/               one folder for each domain: vault, providers,
                          projects, data, evaluators, runs, ratings
  lib/                    API client, query keys, formatters, mocks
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
