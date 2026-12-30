# Siri Glasses build tracker

## Phase 1 — Architecture and design foundation
- [x] Scaffold strict TypeScript Next.js app and install the core UI/3D stack.
- [x] Add shared design tokens, typography, and reusable store components.
- [x] Add PostgreSQL/Prisma schema and deterministic 60-product seed.
- [ ] Configure a real PostgreSQL database and run the first migration.

## Phase 2 — Homepage
- [x] Build responsive navigation, search suggestions, category and shape discovery.
- [x] Add original 3D frame preview, product cards, wishlist, quick view, and local bag interactions.
- [x] Add membership, sample stores, sample reviews, and service discovery sections.
- [ ] Add sourced, locally stored hero and shoppable video footage.
- [x] Verify homepage desktop and mobile layouts in a browser.

## Phase 3 — Catalog and product pages
- [x] Build URL-synchronized listing filters, sorting, and pagination.
- [x] Build product gallery, zoom, specifications, sample reviews, and delivery lookup.
- [x] Connect catalog reads, product detail lookups, and inventory availability to PostgreSQL.
- [ ] Apply migrations and verify live catalog data with a configured database.

## Phase 4 — 3D try-on
- [x] Add procedural original eyewear shapes with a landmark-following 3D preview.
- [x] Add local MediaPipe face tracking, webcam setup, and photo fallback.
- [x] Add local-only processing, color/frame switching, camera cleanup, and responsive browser checks.
- [ ] Calibrate product-specific frame fit and verify alignment/performance on physical devices.

## Phase 5 — Accounts and checkout
- [x] Add password-based authentication, hashed sessions, role checks, login throttling, and admin bootstrap.
- [x] Add protected order history, return requests, saved addresses, and prescription-record listing.
- [ ] Add lens wizard, prescriptions, contact powers, and private uploads.
- [ ] Add persistent cart, coupons, server-priced checkout, and Razorpay test flow.

## Phase 6 — Customer services
- [ ] Add orders, tracking, returns, appointments, and store services.
- [ ] Add membership, FAQ, and support workflows.

## Phase 7 — Administration
- [x] Add protected product, inventory, model, order, coupon, and banner endpoints and dashboard.
- [x] Add administrator role checks and persisted audit history.
- [ ] Apply the database migration and verify admin workflows against a configured PostgreSQL database.

## Phase 8 — Delivery and quality
- [x] Add focused password hashing and verification tests.
- [ ] Add broader Playwright coverage for customer journeys and configured-DB workflows.
- [ ] Run accessibility, responsive, performance, and production-build checks.
- [ ] Finish deployment, auth, payment, camera, media, and admin setup guides.
