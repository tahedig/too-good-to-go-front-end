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

## Running the frontend against the local backend

1. Start the API (in the backend checkout):

   ```bash
   docker compose up -d
   docker compose ps          # api must be "running"; 0.0.0.0:8080->8080/tcp
   curl -i http://localhost:8080/health
   ```

2. Start the frontend: `npm run dev`. The Vite proxy forwards `/api/*` to
   `http://localhost:8080` and strips the `/api` prefix, so the browser only talks
   to `http://localhost:5173` (no CORS involved). Point it somewhere else with
   `VITE_PROXY_TARGET=http://host:port npm run dev`, and never set
   `VITE_API_BASE_URL` to an absolute URL unless that host allows CORS.

3. Vendor login needs the vendor role. `docker-compose.yml` does not set
   `VENDOR_PHONES`, so every OTP login becomes a `customer` and all `/vendor/*`
   routes answer `403`. Add the phone and recreate the container:

   ```yaml
   api:
     environment:
       VENDOR_PHONES: "+989121234567"
       ADMIN_PHONES: "+989121234568"
   ```

   ```bash
   docker compose up -d --force-recreate api
   ```

   Roles are only assigned when the user row is created (`user_roles`), so either
   use a fresh phone or promote the existing row, then log in again:

   ```bash
   docker compose exec db psql -U app -d tgtg \
     -c "UPDATE user_roles SET role_id = 2 WHERE user_id = (SELECT id FROM users WHERE phone = '+989121234567');"
   ```

   `OTP_EXPOSE_CODE=true` (already in `docker-compose.yml`) makes
   `/auth/otp/request` return `debug_code`, which the vendor login page shows.

4. Demo stores/offers/reservations come from the seed profile:

   ```bash
   docker compose --profile seed run --rm seed
   ```

5. The product create/edit/delete/publish routes do not exist in the backend yet
   (see the contract below). To exercise that flow end to end, run the bundled
   stand-in for just those routes — everything else keeps hitting the real API:

   ```bash
   npm run mock:vendor                                # terminal 1, :8081
   VITE_MOCK_VENDOR_OFFERS=true npm run dev           # terminal 2
   ```

   The mock keeps offers in memory and implements validation errors in the same
   `{ error: { message, details } }` shape the backend uses.

## Vendor dashboard API integration

The implemented vendor pages use service modules under `src/services/vendor/`:

- `productsService.ts` — product listing, detail, create/edit, remove, publish and unpublish operations
- `ordersService.ts` — vendor order listing
- `reservationsService.ts` — vendor reservation listing

The supplied Go API list is now used by `ordersService.ts` and `reservationsService.ts`: both load the authenticated vendor's orders from `GET /orders`, including cursor pagination. The current contract has no separate reservation endpoint or delivery-confirmation action, so the reservation view is read-only. New integrations use `apiRequest` in `src/lib/api/client.ts`, which reads `VITE_API_BASE_URL` and the stored access token.

### Vendor product API contract

`productsService.ts` is wired to the backend and no longer writes products to `localStorage` in live mode. The pages use this contract:

| Operation | Method and path | Body / response |
| --- | --- | --- |
| List (incl. drafts) | `GET /vendor/offers?store_id=&limit=&cursor=` | `{ items: Offer[] }` or `{ offers: Offer[] }` |
| Create | `POST /vendor/offers` | offer payload, returns the created `Offer` |
| Update | `PATCH /vendor/offers/{id}` (falls back to `PUT`) | offer payload |
| Delete | `DELETE /vendor/offers/{id}` | `204` or the deleted offer |
| Publish / unpublish | `PATCH /vendor/offers/{id}/status` | `{ "is_active": true \| false, "status": "active" \| "inactive" }` |

Offer payload (snake_case, matching the public catalogue DTOs):

```json
{
  "store_id": "store-public-id",
  "title": "…",
  "description": "…",
  "category_name": "نانوایی",
  "original_price": 120000,
  "price": 45000,
  "quantity_available": 4,
  "quantity_total": 4,
  "pickup_start": "2026-11-26T18:00:00+03:30",
  "pickup_end": "2026-11-26T19:00:00+03:30",
  "cancellation_deadline": "2026-11-26T16:00:00+03:30",
  "allergens": ["gluten"],
  "allergens_declared": true,
  "image_url": "https://…",
  "image_urls": ["https://…"],
  "status": "active",
  "is_active": true
}
```

Both route layouts are attempted, so the pages also work when offers are nested under the store: `GET|POST /vendor/stores/{storeId}/offers`. A `404`, `405` or `501` means "route not mounted here" and the next candidate is tried; any other status is reported to the user. When neither layout answers, the product list falls back to the read-only public catalogue (`GET /stores/{id}/offers` + `GET /offers/{id}`) and the pages show a warning that names the missing endpoint instead of pretending the change was saved.

Image upload is not part of the contract yet: only remote `http(s)` image URLs are sent (`image_url`, `image_urls`). Files picked from the device stay in the browser and the editor states this next to the image picker.

The `?preview=1` DEV flag still runs the pages against the local demo adapter (`tahedig.vendor.products.v1` in `localStorage`) so the UI can be reviewed without a backend.

To check which vendor routes a running backend exposes:

```bash
curl -s "$API_BASE/swagger/doc.json" | grep -o '"/vendor/[^"]*"' | sort -u
```

At the time of writing, `tahedig/too-good-to-go-back-end` (`main`, commit `d3d7381`) registers only `/vendor/stores`, `/vendor/store-requests`, `/vendor/store`, `/vendor/dashboard` and `/vendor/orders*`; there is no vendor offer create/edit/delete/status route and no image-upload route. Until those routes exist, saving a product surfaces the missing-endpoint error above.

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
