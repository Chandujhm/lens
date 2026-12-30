# Siri Glasses

An original eyewear storefront built with Next.js App Router, TypeScript, Tailwind CSS, Framer Motion, Three.js, PostgreSQL, and Prisma. The shopping flow uses familiar eyewear-commerce patterns while keeping Siri Glasses branding, names, copy, and assets original.

   ## Run the storefront preview

   Requirements: Node.js 20.9 or later and npm. The sample storefront can run without PostgreSQL, but sign-in, account data, and the admin dashboard require a working PostgreSQL database.

   1. Install dependencies:

   ```powershell
   npm install
   npm run mediapipe:sync
   ```

   2. Generate the Prisma client:

   ```powershell
   npm run db:generate
      ```

   3. Start the development server:

      ```powershell
      npm run dev -- --port 3001
      ```

   Open [http://localhost:3001](http://localhost:3001).

   Available preview routes include `/shop`, `/shop/eyeglasses`, `/products/aster-eyeglasses-01`, `/try-on`, and `/cart`. Catalog filters, sorting, and pagination are reflected in the URL. The sample bag is stored in this browser only; there is no live checkout or inventory connection.

## Virtual try-on

Open [http://localhost:3001/try-on](http://localhost:3001/try-on), or use a product card's **Try on** action. Grant camera permission on localhost (or HTTPS), then choose a frame and color. The locally bundled MediaPipe model tracks one face in the browser; the Three.js frame preview follows the detected landmarks. A local photo can be used instead, with no image or face data uploaded. Stop the camera or clear the photo to release the stream and image.

The fit is an approximate style preview, not optical sizing or a prescription recommendation. The included frames are procedural shapes, not calibrated product-specific GLB models. In development, add `?debug=1` to `/try-on` to see red video, green local-overlay, and blue projected-model bridge markers with coordinate measurements. Model and WASM assets are listed in [`docs/ASSET_SOURCES.md`](./docs/ASSET_SOURCES.md); browser checks and physical-device limitations are in [`AR_TRYON_TEST_REPORT.md`](./AR_TRYON_TEST_REPORT.md) and [`AR_ALIGNMENT_REPORT.md`](./AR_ALIGNMENT_REPORT.md).

`npm run mediapipe:sync` copies the pinned MediaPipe WASM loaders and applies a narrow logging fix: only the exact XNNPACK CPU-delegate INFO line is sent to `console.info`; other errors retain their normal error level.

## Database setup (Windows, no administrator access)

The project uses a separate PostgreSQL 16 cluster under `%LOCALAPPDATA%\SiriGlasses\PostgreSQL` on `127.0.0.1:5433`. It does not modify the existing PostgreSQL Windows service or its data. Run once from the project directory:

```powershell
npm run db:setup
npx prisma validate
npx prisma generate
npx prisma migrate status
npx prisma migrate deploy
npm run db:seed-auth
npm run db:seed
npm run db:check
npm run db:verify
```

`npm run dev` starts this project-owned cluster automatically if it is stopped. Use `npm run db:stop` to stop only this cluster; the original Windows PostgreSQL service is left alone. The setup command saves a one-time, user-only backup of the original environment file as `.env.postgres-backup` and writes new local connection credentials into ignored `.env`.

The application and migration roles are separate non-superusers. Prisma migrations use `MIGRATION_DATABASE_URL`; the Next.js app and seeds use `DATABASE_URL`. The cluster-owner credential is stored DPAPI-protected for the current Windows user. No database password is printed by the setup script.

`db:seed-auth` creates configured administrator/customer accounts only when they are missing; it leaves existing accounts unchanged and refuses role conflicts. Keep `ADMIN_EMAIL` and `ADMIN_PASSWORD`, and optionally `CUSTOMER_EMAIL`, `CUSTOMER_PASSWORD`, and `CUSTOMER_NAME` in `.env`. Use different email addresses and passwords of at least 12 characters. Passwords are stored as scrypt hashes; never reuse account passwords or commit `.env`. The separate `npm run db:seed` command adds missing sample records while preserving existing catalog, coupon, and account data.

If the configured administrator already exists but its password is out of sync, run `npm run admin:reset-password`. It asks for the new password twice using a hidden local PowerShell prompt, updates only the configured ADMIN account, and synchronizes `ADMIN_PASSWORD` in the ignored `.env`. To generate and store a new random password locally instead, run `npm run admin:reset-password -- -Generate`; the generated value is not printed.

The general catalog seed creates 60 sample products across eight categories and ten original demo labels. Sample reviews, locations, stock, ratings, and coupons are demo data and must not be presented as real customers or live inventory.

The protected `/admin` dashboard requires a seeded administrator and a working PostgreSQL database. Administrators sign in at `/admin/login` with `ADMIN_EMAIL` and `ADMIN_PASSWORD`; the same API verifies the account's admin role before creating a session. The dashboard supports product creation, pricing and per-variant stock updates, product model URLs/calibration, order status and shipment tracking, coupon and banner activation, and a persisted audit log. Product images and GLB files must be uploaded to a controlled HTTPS asset host before their URLs are entered. Account pages include protected order history, eligible return requests, saved addresses, and prescription-record metadata.

## Available checks

```powershell
npm run typecheck
npm run lint
npm run build
```

## Environment and integrations

`.env.example` lists database, admin bootstrap, payment, storage, and communications variables. Do not put live credentials in source control. Checkout supports COD without a payment provider. Optional UPI, card, and net-banking checkout uses Razorpay Standard Checkout and is enabled only when `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` are set together. The key ID must use Razorpay's `rzp_test_` prefix; live keys are rejected. Configure the Razorpay webhook URL as `/api/webhooks/razorpay` and subscribe to `payment.captured` and `payment.failed`. A public HTTPS callback URL is needed to test webhooks from Razorpay; no payment is treated as successful until its signature and provider-side captured status are verified. Prescription files must use private object storage with access controls; never use a public media bucket for prescriptions.

## Media

Downloaded Unsplash assets and license references are listed in [`docs/ASSET_SOURCES.md`](./docs/ASSET_SOURCES.md). Product cards currently use original SVG frame illustrations. The homepage video and shoppable-video sections still need licensed footage before they can be considered complete.

## Current development status

See [`TASKS.md`](./TASKS.md). Password-based sign-in and protected admin APIs require PostgreSQL and a seeded administrator. The camera try-on now has local MediaPipe face tracking and a Three.js preview; exact frame calibration and validation on physical camera devices remain incomplete. Appointments and payment processing also remain incomplete.
