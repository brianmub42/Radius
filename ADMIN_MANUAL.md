# Radius — Admin & Testing Manual

A quick-start guide for administrators and QA testers to access, operate, and test the **Radius** marketplace platform.

---

## 1. Access & Credentials

### Live Environment
| Resource | URL |
| :--- | :--- |
| **Admin Dashboard** | `http://212.90.121.97:8088` |
| **API Health Check** | `http://212.90.121.97:8088/health` |
| **REST API Base** | `http://212.90.121.97:8088/api/v1` |
| **WebSocket Endpoint** | `ws://212.90.121.97:8088/socket.io/` |

### Test Accounts & Authentication
Authentication uses passwordless OTP (Phone or Email). In test/staging mode, the static OTP code is **`123456`**.

| Role | Email / Phone | OTP Code |
| :--- | :--- | :--- |
| **Admin** | `admin@radius.local` | `123456` |
| **Customer (Requester)** | `customer@radius.local` / `+14155550199` | `123456` |
| **Service Pro (Provider)** | `pro@radius.local` / `+14155550142` | `123456` |
| **Business Fleet Owner** | `sarah@skynetproperties.com` | `123456` |

> **Admin API Authentication:** To obtain a live Admin JWT for API testing, call `POST /api/v1/auth/otp/send` with `admin@radius.local`, then `POST /api/v1/auth/otp/verify` with `code: "123456"` and `role: "ADMIN"`. Pass the returned `accessToken` as `Authorization: Bearer <token>`.

---

## 2. Admin Dashboard Overview

Open **`http://212.90.121.97:8088`** to access the operations portal (supports both **OTP** and **Email & Password** login). The portal is organized into 5 administrative domains in the left sidebar:

### Overview & Finance
| Menu | Purpose |
| :--- | :--- |
| **Executive Dashboard** | Executive KPIs, Action Center alerts (SLA breaches, pending pros, claims, flagged reviews), Conversion Funnel, and Geographic Supply Liquidity. |
| **Financials & Ledger** | Cent-to-cent ledger reconciliation and full **Payments & Escrow Ledger** with status filters (`HELD`, `RELEASED`, `DISPUTED`, `REFUNDED`) and CSV export. |

### Marketplace Operations
| Menu | Purpose |
| :--- | :--- |
| **Users & Customers** | Search/filter all users, create new users or admins, change user roles, and suspend/reactivate accounts (blocks login & search). |
| **Providers Directory** | Manage all providers (`VERIFIED`, `PENDING`, `REJECTED`, `SUSPENDED`), toggle **Featured** placement, verify, or suspend/reinstate. |
| **Jobs & Bookings** | Live operations desk across all booking states with administrative overrides (**Release Payout**, **Force Cancel**). |
| **Service Categories** | Full CRUD for marketplace service categories, toggling **License Required** and **Urgent Dispatch Eligible** flags live. |

### Trust, Safety & Compliance
| Menu | Purpose |
| :--- | :--- |
| **Pro Verifications** | Compliance queue for pending providers. Inspect signed license links and **Approve** or **Reject** with a custom reason. |
| **Disputes & 48h SLA** | Active disputes with 48-hour SLA countdown, evidence links, and **Release Payout** / **Refund Customer** with custom resolution notes. |
| **Insurance Claims** | Queue for **Radius Shield** ($10,000 max coverage) claims supporting partial or full payout approval and adjuster notes. |
| **Reviews Moderation** | Inspect all reviews, flag/unflag anti-collusion spam, delete abusive reviews, and manually trigger **Anti-Spam Rating Aggregation**. |

### Growth & Monetization
| Menu | Purpose |
| :--- | :--- |
| **Promoted Listings** | Control sponsored CPC ad campaigns: **Pause / Resume** and **Reset Daily Spend**. |
| **Local Adverts** | Publish official local promo banners, toggle active/paused, or delete inappropriate adverts. |
| **Subscriptions & MRR** | Full subscriber roster, MRR metrics, and manual plan **Grant / Upgrade / Cancel / Reactivate** controls. |
| **Business Accounts** | Corporate/property management accounts, team sizes, recurring templates, **Generate Invoice**, and **Mark Paid / Void**. |
| **Lead Credits** | Provider credit balances, transaction ledger, and manual **Grant / Deduct** credit adjustments. |

### Platform & System
| Menu | Purpose |
| :--- | :--- |
| **Multi-City Markets** | Launch new metros zero-code, edit city tax rates and service radii, or remove markets. |
| **Pricing & Feature Flags** | Live editor for booking fees, commissions, urgent surcharges, SLA windows, and feature flags (including **Maintenance Mode**). |
| **Broadcasts & Alerts** | Send targeted push & WebSocket announcements (All Users, Providers, Customers, or Specific City) with delivery history. |
| **Audit Logs & Health** | Searchable, filterable immutable audit trail with CSV export, live WebSocket/storage diagnostics, and **Clear Geo Cache**. |

---

## 3. Core Testing Workflows

Use the checklist below to validate end-to-end platform behavior during QA:

### A. Provider Onboarding & Verification
1. Register a provider account via OTP (`role: "PROVIDER"`) and submit a profile (`POST /api/v1/providers/profile`).
2. Confirm the provider does **not** appear in verified-only searches (`GET /api/v1/providers/search?lat=37.7749&lng=-122.4194&verifiedOnly=true`).
3. Approve the provider in the **✅ Pro Verifications** tab (or `POST /api/v1/admin/verifications/:id/approve`).
4. Re-run search and verify:
   - The provider now appears sorted by distance/rank.
   - Phone, email, and exact GPS coordinates are **hidden/masked** (~750m zone) prior to booking confirmation.

### B. Booking, Escrow Hold & Payout Release
1. As a Customer, create a job request (`POST /api/v1/jobs`) and initiate an instant booking (`POST /api/v1/bookings/instant`) or accept a quote (`POST /api/v1/quotes/:id/accept`).
2. Verify fee breakdown:
   - **Requester fee:** 5% (minimum $2.50), waived if on **Radius Plus** under 10 bookings/month.
   - **Urgent surcharge:** Applied only if `isUrgent: true` and the category is urgent-eligible.
   - **Damage protection:** Optional $9.99 flat fee.
3. Verify payment status is **`HELD`** (Stripe manual capture).
4. Transition booking: `BOOKED` → `IN_PROGRESS` (Provider) → `COMPLETED` (Provider) → `PAID_OUT` (Requester confirms, or auto-confirmed after 72h).
5. Verify provider commission is **12%** (`PRO_BASIC`) or **8%** (`PRO_PLUS`).

### C. Dispute Arbitration & Escrow Freeze
1. When a booking is in `COMPLETED` status, open a dispute as the Customer (`POST /api/v1/bookings/:id/dispute`) with a reason and evidence.
2. Confirm funds remain frozen (`DISPUTED`) and the item appears in **⚖️ Disputes & SLA** with a 48-hour SLA timer.
3. Resolve the dispute as Admin:
   - **Release Payout** → transitions to `PAID_OUT` and transfers net payout to provider.
   - **Refund Customer** → transitions to `CANCELLED` and refunds customer.

### D. Multi-City Zero-Code Launch
1. Add a new city via `POST /api/v1/admin/cities` (specifying `slug`, `currency`, `taxRatePercent`, `center`, `serviceRadiusKm`, and `enabledCategories`).
2. Verify `GET /api/v1/cities` immediately lists the new city without restarting or deploying code.

### E. Promoted Listings & Anti-Displacement Guardrails
1. Create a CPC campaign for a **VERIFIED** provider (`POST /api/v1/promotions`). Verify unverified providers are rejected.
2. Run a search in that city/category and confirm:
   - At most **1** result is marked `isSponsored: true`.
   - Providers outside the user's search radius are never injected.
3. Record clicks (`POST /api/v1/promotions/:id/click`) until `dailyBudgetCents` is reached and verify status changes to `BUDGET_EXHAUSTED`.

### F. Financial Reconciliation Check
1. Open **📊 Financial Reconciliation & Funnel** or call `GET /api/v1/admin/analytics/reconciliation`.
2. Confirm `isReconciled: true` and verify:
   - `grossVolumeCents = agreedServicesCents + requesterFeesCents + taxCollectedCents + insuranceFeesCents`
   - `agreedServicesCents = providerPayoutsCents + providerCommissionsCents`

---

## 4. Quick API Smoke Test

Run these commands from any terminal to verify the live server:

```bash
# 1. Health check
curl http://212.90.121.97:8088/health

# 2. List service categories
curl http://212.90.121.97:8088/api/v1/categories

# 3. List configured cities
curl http://212.90.121.97:8088/api/v1/cities

# 4. Request Admin OTP (returns mockCode: "123456")
curl -X POST http://212.90.121.97:8088/api/v1/auth/otp/send \
  -H "Content-Type: application/json" \
  -d '{"destination":"admin@radius.local"}'

# 5. Verify OTP to receive Admin JWT
curl -X POST http://212.90.121.97:8088/api/v1/auth/otp/verify \
  -H "Content-Type: application/json" \
  -d '{"destination":"admin@radius.local","code":"123456","role":"ADMIN"}'
```

---

## 5. Testing Notes & Troubleshooting

- **In-Memory Test State:** The live staging backend (`radius-backend`) currently uses the in-memory store for fast testing. To wipe test data and start a fresh test cycle, restart the PM2 process on the server:
  ```bash
  pm2 restart radius-backend
  ```
- **Automated Regression Suite:** To run all 68 backend unit/integration tests locally or on the server:
  ```bash
  npm test
  ```
- **Logs:** View live backend logs on the server via `pm2 logs radius-backend`.
