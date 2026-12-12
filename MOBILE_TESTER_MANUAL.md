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
| **Customer (Find a Service)** | `customer@radius.local` | `Radius2026!` | `123456` |
| **Service Provider (Pro)** | `pro@radius.local` | `Radius2026!` | `123456` |

---

## 3. QA Testing Checklists

### Suite A — Authentication, Show/Hide Password & Forgot Password
1. **Show / Hide Password:** On the **Sign In** screen, type a password and tap **Show** / **Hide** to confirm text toggles cleanly between masked and visible.
2. **Create Account (Role Selection):** Tap **Create Account**, choose either **🔍 Find a Service** or **🛠️ Service Provider**, fill in Name, Email, Phone, Password, and Confirm Password (test **Show / Hide** on both fields), and submit.
   - *Expected:* Customers land on **Find a Service**; Providers land on **Profile & License Verification**.
3. **Forgot Password Flow:** Tap **Sign Out** (top-right) → **Forgot Password?** → enter `customer@radius.local` → tap **Send Reset Code** → enter code **`123456`** and a new password (test **Show / Hide**) → tap **Reset Password** → sign in with the new password.

### Suite B — Customer Mode (🔍 Find a Service)
1. **Location & Radius Search:** Grant Location permission (or test denying it to verify manual city entry). Adjust the radius pills (`5 km`, `10 km`, `20 km`, `50 km`) and switch categories (`Electrical`, `Plumbing`, `Locksmith`, etc.).
2. **Privacy & Sponsored Guardrails:**
   - Confirm top sponsored pro displays the **`SPONSORED`** badge.
   - Confirm provider cards show only an **approximate zone (~750m)** and **no phone number or email** before booking confirmation.
3. **Instant Booking & Fee Breakdown:** Tap **Book Now** on a verified pro:
   - Enter a job description, private service address, and agreed amount (e.g. `$150`).
   - Toggle **Urgent 24/7 Dispatch** (adds `$20.00` on urgent-eligible categories) and **Radius Shield Property Protection** (`$9.99`).
   - Verify the live breakdown: Agreed Price + 5% Booking Fee (min `$2.50`) + Urgent Surcharge + 8.5% City Tax + `$9.99` Protection.
   - Tap **Confirm & Authorize Payment** → confirm escrow hold alert and tap **Track Job**.
4. **Tracking, Chat & Review:** Open **Booking Chat** to exchange messages, confirm completion once the pro marks the job done, and submit a 1–5 star review.

### Suite C — Service Provider Mode (🛠️ Service Provider)
Switch to **🛠️ Service Provider** using the top segmented bar (or sign in as `pro@radius.local`).

1. **Profile & License Verification:** Open **Profile & License Verification**, select trade categories, set service radius, tap **Select Document** (generates signed upload URL), and tap **Submit for Verification**.
   - *Expected:* Application appears in the Admin Portal's **Pro Verifications** queue (`http://212.90.121.97:8088`).
2. **Real-Time Service Request Alerts (2-Phone Test):**
   - Keep **Phone A** signed in as `pro@radius.local` in **Service Provider** mode (verify **🟢 Live Dispatch Active** is shown).
   - On **Phone B**, sign in as `customer@radius.local` and submit a new booking.
   - *Expected:* **Phone A** immediately displays a dark-navy/red **Live Alert Banner** at the top of the screen and adds the request under **🔔 Live Incoming Requests**. Tap **View** to jump to the Job Inbox.
3. **Job Inbox Lifecycle:** Open **Job Inbox & Live Bookings**:
   - Verify confirmed customer address and phone are now visible.
   - Tap **Start Job** (`BOOKED` → `IN_PROGRESS`), then **Mark Complete** (`IN_PROGRESS` → `COMPLETED`).
4. **Earnings & Pro Plus:** Open **Earnings & Escrow Payouts** to verify gross bookings, commission deduction (12% standard / 8% Pro Plus), and net payout history.

---

## 4. How to Report a Bug

When reporting an issue, please include:
1. **Phone Model & Android Version** (e.g., Samsung Galaxy A54, Android 14)
2. **User Role & Account Used** (`Customer` or `Service Provider`)
3. **Screen Name** (e.g., Login, Forgot Password, Book Now, Job Inbox)
4. **Steps to Reproduce** + **Expected vs. Actual Result**
5. **Screenshot or Screen Recording**
