# MyHisab — Personal & Partner Expense Management App

MyHisab is a mobile-first personal and shared household expense management application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **MongoDB Atlas**.

## Key Features

- **Authentication & Security**: Register with name, phone number, email, and password; login with email or phone; bcrypt password hashing; HTTP-only JWT session cookies; OTP-based forgot/reset password; change password; profile updates; server-side route & API protection.
- **Expense Management (₹)**: Add, edit, and delete expenses with confirmation popups; 10 default categories plus full create/edit/delete custom categories; payment methods (`UPI`, `Cash`, `Debit Card`, `Credit Card`, `Net Banking`, `Other`); search by title; filter by date, month, year, and category.
- **Income & Monthly Budgets**: Record monthly salary and additional income; set and edit monthly expense budgets; automatic budget warnings when spending reaches 80% or exceeds 100%; donut breakdown chart; daily, weekly, monthly, and yearly analytics.
- **Partner Access (Shared Household)**: Primary owner can invite a partner by registered email or phone number; partner can accept or reject invitations; both independently registered accounts share the exact same household financial records (with creator/editor attribution) without duplicating data or sharing passwords; owner can remove partner access anytime.
- **Reports & Theme**: Export CSV and Excel (`.xlsx`) monthly or all-time reports; Light and Dark mode.
- **Installable PWA & Android APK Ready**: Manifest, service worker, offline fallback, smart device-aware "Install App" option in Profile, and `capacitor.config.ts` ready for Android APK packaging.
- **UPI & Bank Payment Detection (Suggested Expenses)**: Parses UPI/bank debit alerts into **Suggested Expenses** with pre-filled amount, date, and payment method; never auto-saves without confirmation; prevents duplicates via database-enforced fingerprints. Includes PWA Share Target + Clipboard/Scan on web, Apple Shortcuts Webhook support on iPhone, and a native Android `NotificationListenerService` bridge (`android-bridge/`) for Capacitor APK builds.

## Project Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── auth/         # register, login, logout, forgot-password, reset-password, me, change-password
│   │   ├── budget/       # GET, PUT monthly budget
│   │   ├── categories/   # GET, POST, PATCH, DELETE expense categories
│   │   ├── dashboard/    # Aggregated dashboard & analytics endpoint
│   │   ├── expenses/     # GET, POST, PATCH, DELETE expenses
│   │   ├── export/       # CSV & Excel (.xlsx) report download
│   │   ├── incomes/      # GET, POST, PATCH, DELETE income
│   │   └── partner/      # Shared household invitations & membership management
│   ├── analytics/        # Spending Analytics screen (Week/Month/Year + top categories)
│   ├── budget/           # Monthly Budget, Donut Breakdown & Income screen
│   ├── dashboard/        # Home Dashboard screen
│   ├── forgot-password/  # OTP password recovery flow
│   ├── login/            # Sign in page
│   ├── offline/          # PWA offline fallback page
│   ├── profile/          # Profile, Partner Access, Categories, Export, Install App, Theme
│   ├── register/         # Create account page
│   └── transactions/     # Full searchable & filterable transaction history
├── components/           # AppShell, Charts, Modals, ThemeProvider, PwaManager, ToastProvider
├── lib/                  # MongoDB Atlas client, JWT/bcrypt auth, Zod validators, formatters, mailer
├── middleware.ts         # Route protection & auth redirects
└── types/                # Shared TypeScript DTO interfaces
```

## Local Development Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and set your values:
   ```env
   MONGODB_URI=your-mongodb-atlas-connection-string
   MONGODB_DB=myhisab
   JWT_SECRET=a-strong-random-secret-key-at-least-32-chars
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```
   *(Optional)* Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` to send real Password Reset OTP emails. When SMTP is omitted in development mode, OTP codes are logged to the server console and shown in a dev-mode hint.

3. **Run the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Production build**:
   ```bash
   npm run build
   npm start
   ```

## Deployment Notes

- Deploy to **Vercel**, **Railway**, **Render**, or any Node.js host over **HTTPS** (HTTPS is required for PWA installation on Android/iOS).
- Add `MONGODB_URI`, `MONGODB_DB`, `JWT_SECRET`, `NEXT_PUBLIC_APP_URL`, and SMTP variables in your hosting provider's environment settings.
- In MongoDB Atlas **Network Access**, allow connections from your deployment host (or `0.0.0.0/0` if using serverless platforms with dynamic IPs).

## Packaging as an Android APK (Capacitor)

Because MyHisab relies on Next.js server-side API routes and MongoDB Atlas credentials, deploy the Next.js app to an HTTPS URL first, then wrap it with Capacitor using `capacitor.config.ts`:

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
# Set CAPACITOR_SERVER_URL=https://your-deployed-myhisab-url.com before syncing
npx cap sync android
npx cap open android
```
From Android Studio, choose **Build -> Build Bundle(s) / APK(s) -> Build APK(s)** to generate your `.apk` file.

### Enabling Android Notification Detection in the APK

1. Copy `android-bridge/TransactionNotificationService.java` and `android-bridge/TransactionListenerPlugin.java` into `android/app/src/main/java/com/myhisab/app/`.
2. Register `TransactionNotificationService` inside `android/app/src/main/AndroidManifest.xml` with `android.permission.BIND_NOTIFICATION_LISTENER_SERVICE`.
3. Register `TransactionListenerPlugin.class` in `MainActivity.java`.
4. Grant **Notification Access** for MyHisab in Android Settings to automatically queue Google Pay, PhonePe, Paytm, BHIM, and Bank SMS notifications into Suggested Expenses.
