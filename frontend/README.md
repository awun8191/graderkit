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
npm test             # Vitest unit tests
npm run test:e2e     # Playwright smoke test, see Tests below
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

The value is read at build time, so rebuild after you change it. Only `1`
turns mocks on; unset, `0` and any other value keep them off. When the switch
is off, the mock handler and fixtures are left out of the build and the typed
client calls the real `/api/v1` proxy. Each build runs
`scripts/check-mock-isolation.mjs` to verify that no mock fixture strings are
in the default `.next` output. Run it alone with
`npm run check:mock-isolation`. The mock state starts with a demo
workspace: an unlocked vault, three keys, three projects, datasets, evaluators,
runs and human ratings. The passphrase for the demo vault is
`graderkit-demo`. Mock state lives in memory and resets when the page reloads.
The mock model catalog uses synthetic `demo-*` placeholders, not a snapshot of
a provider catalog.

## Tests

Unit tests use Vitest and cover the formatters and the API error mapping:

```bash
npm test
```

The end-to-end smoke test uses Playwright with Chromium. It checks the vault,
key, provider and model flows against the real API and a fake
OpenAI-compatible provider. Start the three services first:

```bash
# Terminal 1: fake provider
node e2e/fake-provider.mjs

# Terminal 2: API with a temporary data dir
cd ../backend
GRADERKIT_DATA_DIR=/tmp/gk-ui-test uv run alembic upgrade head
GRADERKIT_DATA_DIR=/tmp/gk-ui-test \
GRADERKIT_PROVIDER_BASE_URL_OVERRIDES='{"openai":"http://127.0.0.1:9099/v1"}' \
uv run uvicorn graderkit.main:app --host 127.0.0.1 --port 8010

# Terminal 3: web app without mocks
cd frontend
GRADERKIT_API_URL=http://127.0.0.1:8010 npm run dev
```

Install Chromium one time, then run the test:

```bash
npx playwright install chromium
npm run test:e2e
```

- `PLAYWRIGHT_BASE_URL` sets the app URL. The default is `http://localhost:3000`.
- `E2E_VAULT_PASSPHRASE` sets the vault passphrase. The default is
  `correct horse battery staple`.
- `PLAYWRIGHT_WEBSERVER=1` makes Playwright start the Next.js dev server. The
  web server is off by default.
- The test sets up the vault on a new data dir. When the vault already exists,
  set `E2E_VAULT_PASSPHRASE` to its passphrase.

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
