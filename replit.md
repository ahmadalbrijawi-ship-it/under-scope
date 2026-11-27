# Under Scope website

## Running on Replit
- Keep the imported pnpm workspace, React/Vite frontend, Express API, and PostgreSQL stack.
- Node.js 24 and pnpm 10.26.1 are installed.
- Click Run to start the `Start application` workflow (`pnpm dev`).
- The frontend listens on `0.0.0.0:5000` and proxies `/api` to the API on port 8080.
- The corporate website is `/`; the administration page is `/admin`; health is `/api/healthz`.
- Root commands accept Replit environment settings without requiring a local `.env`. An optional `.env` still works locally.

## Database and credentials
- The initially empty Replit development PostgreSQL database was initialized using `pnpm db:push`.
- The imported API automatically creates its built-in products and companies when their lists are first requested. These are defaults, not restored business data.
- Real customer, order, and wallet data were not included in the import.
- Configure `ADMIN_USERNAME` and `ADMIN_PASSWORD` in Replit Secrets for admin access. `SESSION_SECRET` is already supplied.
- Do not put credentials in source files or documentation.
- Do not push schema changes to an existing external database without confirming the target and reviewing changes.

## Optional external services
- Customer email sign-in and invoice delivery require `RESEND_API_KEY` and a verified sender configured through `RESEND_FROM_EMAIL`.
- Online payments and wallet top-ups require the existing Moyasar settings: `MOYASAR_PUBLISHABLE_KEY`, `MOYASAR_SECRET_KEY`, and `PUBLIC_APP_URL`. Use test credentials before real transactions.
- Image uploads require Google Cloud credentials with signing permissions, `PRIVATE_OBJECT_DIR`, and appropriate bucket CORS settings. See `HANDOVER.md`.
- No external credentials were invented, and these services have not been verified.
- Review the imported contact settings and business defaults before public use.

## Checks
- Install: `pnpm install --frozen-lockfile`
- Typecheck and production build: `pnpm build`
- Existing unit tests: `pnpm test`
- Browser tests require a separate test environment and admin credentials; they may modify data.
- Vite was updated to 7.3.8 because the imported 7.3.7 package was blocked by the package security registry.

## Production
- Build with `pnpm build`; run with `pnpm start`. Express serves the built Vite website and `/api` together on `0.0.0.0`, using the platform's `PORT` or defaulting to 5000.
- Configure `ADMIN_USERNAME`, `ADMIN_PASSWORD`, and `SESSION_SECRET` securely for production. The platform supplies `DATABASE_URL`.
- The build and startup commands do not migrate, clear, copy, or reset any database. Review database changes in Publishing; never choose to overwrite production data for a routine publish.
- Keep existing custom-domain settings. Do not infer that the company domain is connected merely because it appears in website content.
