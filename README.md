# Mentorship Finance

A full-stack, production-ready accounting and financial management web application built for EdTech companies using **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **TypeORM**, and **Neon Serverless PostgreSQL**.

## Features

- **Dashboard**: Real-time Current Balance, Bank vs Cash Balance, Total Income, Total Expenses, Monthly Income/Expenses, Monthly Income vs Expense chart, Expense Category breakdown, Recent Transactions, and date/month filters.
- **Income Management (`/income`, `/income/new`)**: Record, edit, search, filter, and soft-delete income transactions; upload invoice/receipt attachments; preview A4 printable receipts and download PDF receipts.
- **Expense Management (`/expenses`, `/expenses/new`)**: Record, edit, search, filter, and soft-delete expenses with receipt attachments, printable A4 payment vouchers, and PDF voucher downloads.
- **Bank & Cash Management (`/accounts`)**: Manage multiple Bank and Cash accounts with opening balances, deposits, withdrawals, and **internal transfers** (strictly excluded from Income/Expense P&L), plus chronological account statements with running balances and PDF export.
- **Teacher & Employee Ledger (`/ledger`, `/ledger/[id]`)**: Manage teacher/mentor and staff profiles, record monthly salary/honorarium payments (automatically linked to expenses and source accounts), inspect individual ledger statements, and download PDF payment vouchers.
- **Purchases & Assets (`/purchases`, `/assets`)**: Record regular consumable purchases (e.g., sugar, jaggery, stationery) and asset purchases (automatically registered in the Asset Register), attach invoices, download Purchase Vouchers, and manage fixed asset valuation/condition/status.
- **Reports & Statements (`/reports`)**: 13 financial reports (Daily/Monthly Income & Expenses, Yearly Financial Report, Monthly P&L Summary, Current Account Balances, Bank/Cash Statements, Teacher & Employee Payment Reports, Purchase Report, Category-wise Expense Report) with date filtering, A4 printing, PDF download, CSV export, and Excel (`.xlsx`) export.
- **Security & Data Integrity**: Credentials authentication (`bcryptjs` + HTTP-only `jose` JWT sessions), atomic TypeORM database transactions with pessimistic row locks, decimal-safe `BigInt` minor-unit arithmetic (`NUMERIC(14,2)`), negative-balance protection, soft deletes with balance reversal, and immutable audit logs (`/settings`).

## Technology Stack

- **Framework**: Next.js 16 (App Router, Server Components, Route Handlers)
- **Language**: TypeScript
- **Database & ORM**: Neon Serverless PostgreSQL + TypeORM (migrations & repositories)
- **Validation & Forms**: Zod + React Hook Form
- **UI & Charts**: Tailwind CSS, Lucide React, Recharts, Sonner
- **Exports**: jsPDF + jspdf-autotable (PDF), `write-excel-file` (`.xlsx`), CSV, A4 `@media print`

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your Neon PostgreSQL connection string and authentication secret:

```bash
cp .env.example .env
```

Required variables in `.env`:

- `DATABASE_URL`: Your Neon PostgreSQL connection string (`postgresql://...?sslmode=require`)
- `AUTH_SECRET`: Long random secret (`openssl rand -base64 32`)
- `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`: Initial admin credentials for seeding

### 3. Run Database Migrations & Seed Defaults

```bash
npm run db:setup
```

Or run them separately:

```bash
npm run db:migrate
npm run db:seed
```

This creates all 11 normalized PostgreSQL tables, indexes, and foreign keys, and seeds:
- Your initial Admin user
- Default organization settings (`৳` BDT)
- Default `Main Cash Account` and `Primary Bank Account`
- Default Income, Expense, and Purchase categories

### 4. Start Development Server

```bash
npm run dev
```

Open `http://localhost:3000` and sign in at `/login` with the admin credentials configured in `.env`.

## Verification & Testing

```bash
# Run unit tests for decimal-safe money arithmetic, accounting rules & validations
npm test

# Type-check TypeScript
npx tsc --noEmit

# Lint codebase
npm run lint

# Build production bundle
npm run build
```

## Project Structure

```text
src/
├── app/
│   ├── (dashboard)/         # Authenticated dashboard pages
│   ├── api/                 # Next.js Route Handlers
│   └── login/               # Admin login page
├── components/              # Reusable UI primitives and feature modules
├── entities/                # TypeORM entities (UUID PKs, NUMERIC(14,2), indexes)
├── lib/
│   ├── auth/                # JWT session management & cookies
│   ├── database/            # Neon TypeORM DataSource, migrations & seed script
│   ├── export/              # CSV & Excel (.xlsx) exporters
│   ├── pdf/                 # A4 PDF receipt, voucher & report generator
│   ├── validations/         # Zod schemas
│   └── money.ts             # Exact BigInt minor-unit decimal math
├── proxy.ts                 # Route & API authentication guard
└── services/                # Business logic & atomic DB transaction services
```

## Deployment (Vercel + Neon)

1. Push this repository to GitHub.
2. Create a Neon Serverless PostgreSQL database and copy its pooled/direct `DATABASE_URL`.
3. Add `DATABASE_URL`, `AUTH_SECRET`, and app metadata environment variables in Vercel Project Settings.
4. Run `npm run db:setup` once against your production `DATABASE_URL` before first login.
5. Deploy!
# mentorshipfinance
# mentorshipfinance
