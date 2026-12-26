# Tahe Dig Frontend

React + TypeScript + Vite + Tailwind CSS v4.

## Getting started

    npm install
    copy .env.example .env
    npm run dev

## Scripts

- `npm run dev` — dev server
- `npm run build` — production build
- `npm run lint` — ESLint
- `npm run format` — Prettier

## Testing vendor store pages locally

The vendor login page is available at `/vendor/login`. For a real backend login, run the backend
in development with `OTP_EXPOSE_CODE=true` and include the test phone in `VENDOR_PHONES`. The OTP
returned by the backend is shown on the login page in a development build.

When the backend store-management routes are not available yet, create `.env.local` in this
frontend project with:

```env
VITE_USE_MOCK_API=true
```

Restart Vite, then open `http://localhost:5173/vendor/stores`. This development-only mode keeps the
same frontend routes and supplies sample stores, a pending request, editing, and add-store behavior
without sending requests to the backend. Set the flag to `false` or remove `.env.local` to test the
real API again.

Run the vendor store integration tests with:

```sh
node --test tests/vendor-stores.test.mjs
node --test tests/vendor-store-preview.test.mjs
```

These tests mock HTTP responses and verify endpoint paths, authorization headers, response mapping,
category loading, the create-request JSON payload, and the no-backend preview flow. They do not
require a running backend or a browser.

## End-to-end API tests

The E2E suites run against a real backend, so they are not part of `npm test`. They need:

- the Go API reachable at `E2E_API_BASE_URL` (default `http://localhost:8080`, no `/api` prefix),
- `OTP_EXPOSE_CODE=true` on that backend, so the tests can read the `debug_code` of the login OTP,
- a seeded database (backend `make seed`, or the Compose `seed` profile) with the demo accounts.

```sh
npm run test:e2e:vendor-offers      # vendor offer CRUD, publish/unpublish, ownership
npm run test:e2e:customer-checkout  # customer login → browse → checkout → confirmation → history
npm run test:e2e                    # both suites, one after another
```

| Variable | Default | Purpose |
| --- | --- | --- |
| `E2E_API_BASE_URL` | `http://localhost:8080` | Backend base URL (routes without `/api`) |
| `E2E_VENDOR_PHONE` | `+989000000002` | Vendor that owns the store used by the fixtures |
| `E2E_CUSTOMER_PHONE` | `+989000000004` | Customer that completes the checkout |
| `E2E_OTHER_CUSTOMER_PHONE` | `+989000000005` | Second customer used for the ownership checks |

The development seeder creates `+989000000001` (admin), `+989000000002`/`+989000000003` (vendors) and
`+989000000004`/`+989000000005` (customers); override the variables above if your environment uses
different numbers.

Both suites log in three phones. With the backend default `OTP_RESEND_COOLDOWN=1m`, running the two
suites back to back can answer `OTP_RESEND_TOO_SOON` because they share demo numbers; for local E2E
runs set `OTP_RESEND_COOLDOWN=0` in the backend `.env`, or wait a minute between the suites.

The customer suite publishes its own surprise bag through the vendor API, so it does not depend on
seeded offers. It verifies the store catalogue, offer details, checkout guardrails, the backend
calculated amount, the stock decrement, the confirmation response, order history, customer
ownership, and idempotent retries. Cleanup unpublishes the fixture offer; the backend keeps offers
that already have orders (delete answers 409), which the test asserts as well.

Both suites fail on step 1 (`GET /health`) when the API is not the process listening on that address.
The customer suite prints the response it received plus the checks below; the vendor suite shows only
the status code.

| Symptom on step 1 | Meaning |
| --- | --- |
| `301`/`308` with a `Location` such as `https://localhost:8443/...` | A proxy or TLS terminator owns the port, not the API. Free the port or point `E2E_API_BASE_URL` at the API |
| `404` with an HTML body | A web server (frontend container, dev server, bare nginx) owns the port |
| `404` with JSON `NOT_FOUND` | Another API version/route prefix is running there |
| `ECONNREFUSED` | Nothing listens — the API is not started. `docker compose --profile seed run --rm seed` starts `db`, `migrate` and `seed` only; run `docker compose up -d` for `api` |
| `503` | The API is up but a dependency (`postgres`, `redis`) is unhealthy; check the `GET /health` body |

The health check does not follow redirects, so the suite reports the `301` itself. A plain `fetch`
(and the vendor suite, which only asserts the status) follows it and can end up reporting a `404`
from the redirect target — `curl -i` is the quickest way to see the real first response.

`docker compose up` in **this** repository publishes the frontend container on port `3000`
(`compose.yaml`), and the staging Compose file can bind it to `127.0.0.1:8080`; stop that container
before running the E2E suites, or point `E2E_API_BASE_URL` at the real API port. If another proxy
owns `8080` and you cannot stop it, publish the API on a free host port instead, e.g. change
`"8080:8080"` to `"8090:8080"` in the backend `docker-compose.yml`, then run with
`E2E_API_BASE_URL=http://localhost:8090`.

## Containers

Build and run the frontend locally:

    docker compose up --build

The container listens on <http://localhost:8080>. It proxies `/api/*` to
`BACKEND_UPSTREAM` after removing the `/api` prefix. Local Compose defaults to
`http://host.docker.internal:8080`, which matches the Go API's exposed port.

Container endpoints:

- `/healthz` — lightweight container health check
- `/version.json` — deployed version and commit metadata

For staging, copy `deploy/staging.env.example` to the ignored
`deploy/staging.env`, replace the placeholder with an immutable commit-tagged
image, and deploy it:

    docker compose --env-file deploy/staging.env -f deploy/compose.staging.yaml up -d

If the API is a service on the same Docker network, set `BACKEND_UPSTREAM` to
its service URL, for example `http://api:8080`.

### Automated staging deployment

Every successful push to `develop` publishes both `develop` and the immutable
`develop-<commit-sha>` tag to GHCR. Staging uses a pull-based deployment: a
systemd timer on the server checks `develop` every two minutes and deploys the
matching immutable tag only when its embedded commit SHA changes.

The server-side poller verifies that the mutable and immutable tags identify
the same image, runs container-local and host-level smoke checks, confirms the
deployed `version.json`, and restores the previous healthy Compose state when
verification fails. A failed registry check leaves the running container
untouched.

The staging server must have Docker and Compose, `curl`, a read-only GHCR login,
the external `staging-app` Docker network, and an ignored `.env` file based on
`deploy/staging.env.example`. Install these repository files in
`/home/fpna/apps/frontend`:

- `deploy/compose.staging.yaml` as `compose.template.yaml`
- `deploy/deploy-staging.sh`
- `deploy/poll-staging-image.sh`

Install `deploy/staging-frontend-update.service` and
`deploy/staging-frontend-update.timer` in `/etc/systemd/system`, then enable the
timer. Deployment logs are available with
`journalctl -u staging-frontend-update.service`.

The GitHub `staging` Environment and its VPN/SSH secrets are not used by this
pull-based design and should be removed after the server timer is verified.
Never store registry tokens or the server `.env` file in the repository.

## Folder structure

- `src/app` — router, App root
- `src/config` — env config
- `src/layouts` — Public / Vendor / Admin layouts
- `src/pages` — route pages
- `src/features` — feature modules (auth, offers, orders, ...)
- `src/components/ui` — design-system components
- `src/lib` — API client, helpers
- `src/hooks`, `src/types`

## Authentication API placeholders

The login and account-recovery screens are implemented under `src/features/auth`.
Set `VITE_API_BASE_URL` in `.env`, then adapt the endpoint paths and response types
in `src/features/auth/api/authApi.ts` when the backend is ready:

- `POST /auth/login`
- `POST /auth/recovery/otp`
- `POST /auth/recovery/otp/verify`

## Vendor dashboard API integration

The implemented vendor pages use service modules under `src/services/vendor/`:

- `productsService.ts` — product listing, detail, create/edit, remove, and unpublish operations
- `ordersService.ts` — vendor order listing
- `reservationsService.ts` — vendor reservation listing

The supplied Go API list is now used by `ordersService.ts` and `reservationsService.ts`: both load the authenticated vendor's orders from `GET /orders`, including cursor pagination. The current contract has no separate reservation endpoint or delivery-confirmation action, so the reservation view is read-only. `productsService.ts` remains a clearly marked local demo adapter because the supplied list does not include vendor product CRUD or image-upload endpoints; the public store-offers endpoint does not provide enough data or operations for product create/edit. New integrations use `apiRequest` in `src/lib/api/client.ts`, which reads `VITE_API_BASE_URL` and the stored access token.

## Customer product details

Selecting an offer from discovery, search, or a public store opens
`/products/:productId` and loads the latest details from `GET /offers/:id`.

## Customer checkout

The `/checkout` page reloads the offer to check its current stock and pickup
details, then creates the reservation with `POST /reservations`, the accepted
pickup terms, and an `Idempotency-Key`. The endpoint requires customer login.
The backend calculates the service fee and final amount, so the exact total is
shown after the reservation response.

## Reservation confirmation

The `/reservations/:reservationId/confirmation` page displays the reservation
response passed through router state, including its reference, pickup code,
status, and final amount. The current backend exposes no
`GET /reservations/:id`; opening the confirmation URL without that state cannot
reload the reservation.

## Design system

Tokens are defined in `src/index.css` (`@theme`) following the approved Figma
design system: colors, Vazirmatn typography, 4px spacing grid, radius, shadows.
RTL is enabled globally (`<html lang="fa" dir="rtl">`).
