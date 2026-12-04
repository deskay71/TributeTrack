# TributeTrack

**Every contribution. Accounted for.**

TributeTrack is a live funeral donation management and accountability platform for Ghanaian families. It records donations as they happen at the funeral grounds and prints a personalised A7 acknowledgement for every supporter. Family heads can follow collections on a live dashboard, and a full financial report is available after the funeral.

## Features

- **Family accounts** sign up with only a username and password. They add the deceased's name, age, burial date (one to three days) and photographs. Each memorial needs administrator approval before it can take donations.
- **Donation booth** for phones and tablets:
  - Each representative signs in with their own PIN, and only one person can record at a time.
  - The session ends after 10 minutes without activity.
  - Every action is logged.
- **A7 acknowledgement receipts** (105 x 74 mm) follow the family's printed card layout (`docs/receipt-sample.png`).
  - Mobile Money and bank receipts show the transaction ID and the sending account number.
  - A monochrome mode is available for thermal printers.
- **Live dashboard** shows totals, method breakdown, recipient totals and a real-time feed. A private live display link can mirror it to a TV or another device.
- **Contribution tracking** by donor, recipient (entire family, spouse, a particular child or relative), group/affiliation, source and representative. Voided entries require a reason.
- **Disbursements** record what was spent, so the balance and cash on hand are always known.
- **Reports and exports:**
  - Printable A4 final financial report.
  - Excel workbook with summary, register, recipients, groups, disbursements and a thank-you call list.
  - Donor phone list for thank-you calls.
- **Administrator console:**
  - Approve, reject, suspend or close memorials.
  - See which families are actively taking donations, with platform analytics.
  - Reset family account passwords.
  - Platform-wide audit trail.

## Stack

- React 19, TypeScript, Vite and Tailwind CSS 4 (single-page app, deployable on Vercel).
- Supabase: Postgres with row-level security, RPC functions, Realtime, Auth and Storage.
- Database schema: `supabase/migrations/`.

## Local development

```bash
cp .env.example .env    # set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY
npm install
npm run dev
```

## Deploying to Vercel

1. Import the repository in Vercel. The framework preset is Vite, the build command is `npm run build` and the output directory is `dist`.
2. Add the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. In Supabase, go to Authentication > URL Configuration and set the Site URL to your Vercel domain.

`vercel.json` already rewrites every route to `index.html`, so links such as `/live/<token>` and `/booth/<id>` work.

## Printing receipts

- Use a portable printer that supports A7 (or 74 mm continuous) paper.
- In the print dialog, choose the A7 landscape paper size, with margins set to None and scale set to 100%.
- Print preferences such as orientation, monochrome and auto-print are saved on each booth device.
