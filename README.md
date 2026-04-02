# AL-BURHAN Industrial Drives Payment Tracker

Private internal business web app for owner-only use.

## Stack

- React + Vite
- Firebase Authentication (email/password)
- Firestore (customers, manufacturers, settings)
- Tailwind (via Vite plugin) + custom CSS system

## Features Implemented

- Owner login/logout
- Dashboard summary cards:
	- Total pending from customers
	- Total pending to manufacturers
	- Overdue bill count
- Customers module:
	- Company list + search + status filters
	- Multi-POC support with primary POC
	- Bill/payment history with statuses
	- WhatsApp reminders and payment confirmations
- Manufacturers module:
	- Company list + search + status filters
	- Multi-POC support
	- Outgoing payment records and confirmations
- Settings page:
	- Owner info
	- Reminder day defaults (Bill and Cash)

## Firebase Setup

1. Create a Firebase project.
2. Enable Authentication:
	 - Sign-in method: Email/Password
	 - Create one owner account manually in Firebase console.
3. Enable Firestore database.
4. Copy `.env.example` to `.env` and fill all values.

Example:

```bash
cp .env.example .env
```

## Firestore Collections

- `customers`
- `manufacturers`
- `settings` (doc id: `owner`)

Each company document stores:

- `companyName`, `email`, `notes`
- `pocs` array
- `bills` array

## Run

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Notes

- WhatsApp integration is implemented using `wa.me` deep links for immediate manual send.
- For true automatic background sends, connect Firebase Cloud Functions + WhatsApp Business API webhook/token flow.
