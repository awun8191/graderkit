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

## Data source

The browser talks only to the real API. The typed client calls `/api/v1/*` on
this origin and the route handler forwards each request to `GRADERKIT_API_URL`.
There is no mock switch, fixture file or demo workspace in the app. A screen
whose endpoint is missing or failing shows its error state with a next step.

Start the API first (see the root README or `../backend/README.md`), then run
the web app with `GRADERKIT_API_URL` pointing at it.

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

# Terminal 3: web app pointed at the API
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
  lib/                    API client, query keys, formatters
```

## Rules

- Use the tokens in `globals.css`. Do not put hex values in components.
- Read `docs/design-guide.md` before you add a component or a page.
- Server data goes in TanStack Query. URL state goes in `nuqs`. Form state
  goes in React Hook Form and Zod.
- All server calls use the typed client from `schema.d.ts`.
- Every table needs loading, empty and error states.
- All UI copy is plain sentence case. Do not use uppercase micro labels or a
  monospace costume; code, IDs, keys and raw model output use monospace.
