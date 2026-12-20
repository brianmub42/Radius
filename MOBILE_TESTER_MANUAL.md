# Radius — Mobile App Tester Manual (Android)

A quick-start QA guide for testing the **Radius** Android app across both **Customer (Find a Service)** and **Service Provider (Pro)** roles.

---

## 1. Download & Install (Android)

- **Direct APK Link:** `http://212.90.121.97:8088/downloads/radius-android.apk` (62 MB, Android `arm64-v8a`)
- **Live Staging API:** `http://212.90.121.97:8088` (pre-configured inside the APK)

### Installation Steps
1. Open the APK link in **Chrome** on your Android phone and tap **Download anyway** if prompted.
2. Tap the downloaded `radius-android.apk` file from your notifications or **Downloads** folder.
3. If prompted, enable **Allow from this source** (*Install unknown apps*), then tap **Install** and **Open**.
4. Look for the **Radius** icon (bold white **R** inside a glowing cyan ring on deep navy).

---

## 2. Test Accounts & Credentials

You can register a brand-new account in either role, or use the pre-seeded staging accounts below (1-tap fill buttons are also available on the Sign In screen):

| Role | Email | Password | Reset / OTP Code |
| :--- | :--- | :--- | :--- |
| **Customer (Consumer)** | `customer@radius.local` | `Radius2026!` | `123456` |
| **Service Provider (Electrician)** | `pro@radius.local` | `Radius2026!` | `123456` |
| **Service Provider (Welder)** | `tunde.welding@radius.local` | `Radius2026!` | `123456` |

---

## 3. QA Testing Checklists

### Suite A — Authentication, Show/Hide Password & Forgot Password
1. **Show / Hide Password:** On the **Sign In** screen, type a password and tap **Show** / **Hide** to confirm text toggles cleanly between masked and visible.
2. **Create Account (Role Selection):** Tap **Create Account**, choose either **🔍 Find a Service** or **🛠️ Service Provider**, fill in Name, Email, Phone, Password, and Confirm Password (test **Show / Hide** on both fields), and submit.
   - *Expected:* Customers land on **Find a Service**; Providers land on **Profile & License Verification**.
3. **Forgot Password Flow:** Tap **Sign Out** (top-right) → **Forgot Password?** → enter `customer@radius.local` → tap **Send Reset Code** → enter code **`123456`** and a new password (test **Show / Hide**) → tap **Reset Password** → sign in with the new password.

### Suite B — Customer Mode (🔍 Customer)
1. **Strict Role Menus:** Confirm the bottom navigation bar shows only Customer tabs (**Explore**, **My Bookings**, **Account**) with no Provider role-switcher.
2. **Search, Nearest Pro & Availability:** Search by keyword (e.g., `welder`, `plumber`, `electrician`), toggle **🟢 Available Now**, sort by **📍 Nearest**, and verify the **⚡ Nearest Service Provider** spotlight card shows live distance, availability status, and 1-tap booking.
3. **Interactive Radar Map & Small Adverts:** Switch to **Map** view to tap nearby provider pins, and verify the compact **Local Adverts** strip with **+ Place Ad**.
4. **Privacy & Sponsored Guardrails:**
   - Confirm provider cards show only an **approximate zone (~750m)** and **no phone number or email** before booking confirmation.
5. **Instant Booking & Fee Breakdown:** Tap **Book Now** on a verified pro:
   - Enter a job description, private service address, and agreed amount (e.g. `$150`).
   - Toggle **Urgent 24/7 Dispatch** (adds `$20.00` on urgent-eligible categories) and **Radius Shield Property Protection** (`$9.99`).
   - Verify the live breakdown: Agreed Price + 5% Booking Fee (min `$2.50`) + Urgent Surcharge + 8.5% City Tax + `$9.99` Protection.
   - Tap **Confirm & Authorize Payment** → confirm escrow hold alert and tap **Track Job**.
6. **Tracking, Chat & Review:** Open **My Bookings** or **Booking Chat** to exchange messages, confirm completion once the pro marks the job done, and submit a 1–5 star review.

### Suite C — Service Provider Mode (🛠️ Service Pro)
Sign in as `pro@radius.local` or `tunde.welding@radius.local` (or register a new Service Provider account).

1. **Strict Role Menus & Live Availability:** Confirm the bottom navigation bar shows only Provider tabs (**Dashboard**, **Job Inbox**, **Earnings**, **Pro Profile**). Toggle **Live Availability** between **🟢 Available Now**, **🟡 Busy**, and **⚪ Offline** and verify it updates for Customers immediately.
2. **Profile & License Verification:** Open **Pro Profile**, select trade categories (including **Welding**, **Plumbing**, **Electrical**), set service radius, tap **Select Document** (generates signed upload URL), and tap **Submit for Verification**.
   - *Expected:* Application appears in the Admin Portal's **Pro Verifications** queue (`http://212.90.121.97:8088`).
3. **Real-Time Service Request Alerts (2-Phone Test):**
   - Keep **Phone A** signed in as `pro@radius.local` in **Service Provider** mode.
   - On **Phone B**, sign in as `customer@radius.local` and submit a new booking.
   - *Expected:* **Phone A** immediately displays a dark-navy/red **Live Alert Banner** at the top of the screen and adds the request under **🔔 Live Incoming Requests**. Tap **View** to jump to the Job Inbox.
4. **Job Inbox Lifecycle:** Open **Job Inbox**:
   - Verify confirmed customer address and phone are now visible.
   - Tap **Start Job** (`BOOKED` → `IN_PROGRESS`), then **Mark Complete** (`IN_PROGRESS` → `COMPLETED`).
5. **Earnings & Small Adverts:** Open **Earnings** to verify gross bookings, commission deduction (12% standard / 8% Pro Plus), and net payout history, and test placing a compact advert from the Dashboard.

---

## 4. How to Report a Bug

When reporting an issue, please include:
1. **Phone Model & Android Version** (e.g., Samsung Galaxy A54, Android 14)
2. **User Role & Account Used** (`Customer` or `Service Provider`)
3. **Screen Name** (e.g., Login, Forgot Password, Book Now, Job Inbox)
4. **Steps to Reproduce** + **Expected vs. Actual Result**
5. **Screenshot or Screen Recording**
