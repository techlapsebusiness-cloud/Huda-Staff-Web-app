# Staff Panel (Ionic Angular)

Web-based front-desk panel for the HUDA clinic API: patients, appointments, online-booking
inbox, live queue with QR check-in, billing/payments with day-close, patient messaging and
an in-app notification center. Built with default Ionic components on the Ionic grid
(`ion-grid` / `ion-row` / `ion-col`) so every page is responsive from phone to desktop.

## Development

1. Start the API from `../server` (`npm run dev`). Make sure `CORS_ORIGIN` in `server/.env`
   includes `http://localhost:8100` (the example file already does).
2. Start the panel:

```bash
npm install
npm start        # ionic/ng serve on http://localhost:8100
```

The dev API base URL is `http://localhost:3333/api/v1` (see `src/environments/environment.ts`).

Sign in with a staff/billing/admin membership — either email + password, or
clinic ID + username + password for username-based staff accounts.

## Production build (static web deploy)

```bash
npx ng build     # outputs to www/
```

- `src/environments/environment.prod.ts` sets `apiBaseUrl` to `/api/v1`, which assumes the
  panel is served behind the same reverse proxy as the API (nginx location `/api/v1` →
  Express on 3333). If the panel is hosted on a separate origin, set the absolute API URL
  there and add that origin to the server `CORS_ORIGIN`.
- Serve `www/` as a static site with SPA fallback (nginx `try_files $uri /index.html;`),
  the same pattern used for the main dashboard.
- The QR scanner uses the webcam via `getUserMedia`, which browsers only allow on HTTPS
  (or localhost) — deploy behind TLS.

Capacitor remains in the project for a future Android build; no native packaging is
required for the web deployment.

## Feature ↔ permission map

| Area | Route | Required permission |
|---|---|---|
| Home dashboard | `/home` | any membership |
| Patients | `/patients` | any (writes need `useClinical`/`viewAllPatients`) |
| Appointments + booking inbox | `/appointments` | `useClinical` for writes |
| Queue (check-in, reorder, QR) | `/queue` | `useClinical` |
| Billing | `/billing` | `manageBilling` |
| Payments / day-close | `/payments` | `manageBilling` view, `recordPayments` to record/close |
| Messages | `/messages` | `sendMessages` to send; log visible to all |
| Notifications | `/notifications` | any membership |
# Huda-Staff-Web-app
