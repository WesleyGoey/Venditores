<div align="center">

# 📦 Venditores

**Event vendor procurement, from the proposal PDF to the event day: AI reads the proposal, splits the budget, finds vendors, and scores their quotes.**

![Laravel](https://img.shields.io/badge/laravel-%23FF2D20.svg?style=flat&logo=laravel&logoColor=white)
![React](https://img.shields.io/badge/react-%2320232a.svg?style=flat&logo=react&logoColor=%2361DAFB)
![TypeScript](https://img.shields.io/badge/typescript-%23007ACC.svg?style=flat&logo=typescript&logoColor=white)
![Inertia.js](https://img.shields.io/badge/Inertia.js-9553E9?style=flat&logo=inertia&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/tailwindcss-%2338B2AC.svg?style=flat&logo=tailwind-css&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat&logo=supabase&logoColor=white)
![Google Gemini](https://img.shields.io/badge/Google%20Gemini-8E75B2?style=flat&logo=googlegemini&logoColor=white)

**[🌐 venditores.fsd.my.id](https://venditores.fsd.my.id)**

</div>

> Team project at **Universitas Ciputra Surabaya** · Nov – Dec 2026 · Team of 3

## Overview

Event committees upload their **proposal PDF**, and Google Gemini turns it into a list of vendor needs with a budget for each. The committee then finds vendors, compares quotes with an AI score, picks a vendor, and tracks the risk of every event. After the event, they review the vendors they used. Vendors have their own accounts to list their products or services, and an admin approves them before committees can see them.

```mermaid
flowchart LR
    A[📄 Upload proposal PDF] --> B[🤖 Gemini analyzes it]
    B --> C[📋 Vendor needs + budget in Rupiah]
    C --> D[🔎 Recommended vendors / search online]
    D --> E[💬 Record and compare quotes]
    E --> F[✅ Choose a vendor]
    F --> G[🏁 Mark the event completed]
    G --> H[⭐ Review vendors in History]
```

## Features

| | Feature | Details |
| :---: | --- | --- |
| 🔐 | **Accounts** | Sign up as a **committee member** or a **vendor**; log in, reset password, and verify email through Supabase Auth |
| 📅 | **Events** | Pick a proposal PDF (max 10 MB) and the name, date, location, budget, and description fill in from its content. Search, filter by status, sort, and mark events completed or not completed |
| 🤖 | **Proposal analysis** | Gemini writes a summary, event scale, expected attendees, and vendor categories with budget percentages, converted to Rupiah so the total always equals the event budget |
| 📋 | **Vendor needs** | Add, edit, delete, and mark as vital; a budget panel shows the total, allocated, and remaining amounts |
| 🏪 | **Vendor accounts** | Vendors list their menus with a price per unit, typed in or extracted by Gemini from an uploaded PDF or photo. New vendor accounts wait for one-time admin approval; rejected vendors see the admin's note |
| ⭐ | **Recommended vendors** | Approved vendors and their menus, rated per menu. Committees pick several menus with quantities and add them as one quote (price per unit × quantity) |
| 🔎 | **Find vendors online** | Tavily searches the web, then Gemini builds a vendor list for the event's category and location with estimated price, contact, website, and source |
| 💬 | **Quotes** | Add manually, from recommended vendors, or from online results; price as a total or per unit. Choose or decline each quote |
| 🎯 | **AI matching** | Final score = 60% spec score from Gemini + 40% price score. Vendor names are never sent to the AI |
| ⏰ | **Risk** | Based on days left before the event, without AI: Urgent (≤30 days), Warning (≤60), Low, or Date passed |
| 🕘 | **History and reviews** | Completed events with the chosen vendors and prices; committees rate chosen vendors 1–5. Only vendors with an account can be reviewed, so reviews always reach a real owner |
| ⚡ | **Realtime** | Pages update without a refresh when data changes, through Supabase Realtime Broadcast |

**Roles:** committee members run events, quotes, and reviews; vendors manage only their own menus; admins only approve vendors and manage recommended menus.

**AI limits** per user per minute: 5 proposal analyses, 10 matchings, 10 vendor searches.

## Tech Stack

| | |
| --- | --- |
| Backend | Laravel 13 (PHP 8.3+), Pest tests |
| Frontend | React, TypeScript, Inertia.js, Tailwind CSS, Radix UI |
| Database | SQLite locally, PostgreSQL on Supabase in production |
| Auth, storage, realtime | Supabase Auth, Storage (S3 API), Realtime Broadcast |
| AI | Google Gemini (main and Lite models), Tavily web search |
| CI/CD | GitHub Actions |

## Getting Started

Requires PHP 8.3+ (with `pdo_sqlite`, `sqlite3`, `mbstring`, `openssl`, `fileinfo`, `curl`), Composer 2, and Node.js 22.

```bash
git clone https://github.com/WesleyGoey/Venditores.git
cd Venditores
composer install
npm install
npm run build
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate
composer run dev
```

Open `http://127.0.0.1:8000`.

| `.env` key | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Needed only for the AI features |
| `GEMINI_MODEL`, `GEMINI_LITE_MODEL` | Main model for reading proposal PDFs and a cheaper Lite model for text-only tasks (defaults in `.env.example`) |
| `TAVILY_API_KEY` | For **Find vendors online** ([free tier](https://tavily.com): 1,000 searches a month) |
| `MAIL_MAILER=log` | Emails are not sent; verification links appear in `storage/logs/laravel.log` |

There are no seeders, demo accounts, or built-in admin. Register through the sign-up page, confirm the email, then promote the account:

```bash
php artisan user:make-admin you@example.com
```

After `git pull`, run `composer install`, `npm install`, and `php artisan migrate`.

<details>
<summary><b>Production setup with Supabase</b></summary>

Laravel stays the backend; Supabase provides PostgreSQL, proposal storage, auth, and realtime. Use region **Southeast Asia (Singapore)**.

1. **Database**: from **Connect → Session pooler** (port 5432; the direct connection is IPv6-only and the transaction pooler does not support prepared statements):
   ```env
   DB_CONNECTION=pgsql
   DB_HOST=aws-0-ap-southeast-1.pooler.supabase.com
   DB_PORT=5432
   DB_DATABASE=postgres
   DB_USERNAME=postgres.<project-ref>
   DB_PASSWORD=<database password>
   DB_SSLMODE=require
   ```
2. **Storage**: create a private bucket `proposals`, then an access key under **Storage → Settings → S3 Connection**:
   ```env
   PROPOSAL_DISK=supabase
   SUPABASE_STORAGE_KEY=<access key id>
   SUPABASE_STORAGE_SECRET=<secret access key>
   SUPABASE_STORAGE_REGION=ap-southeast-1
   SUPABASE_STORAGE_BUCKET=proposals
   SUPABASE_STORAGE_ENDPOINT=https://<project-ref>.storage.supabase.co/storage/v1/s3
   ```
3. **Auth**: Laravel keeps the session and a `users` table linked by `supabase_id`. Copy the secret key (server only, never in frontend code or GitHub):
   ```env
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_SECRET_KEY=sb_secret_...
   ```
   Under **Authentication → URL Configuration**, set the Site URL to the live site and add redirect URLs for the live and local addresses (for example `https://venditores.fsd.my.id/**` and `http://127.0.0.1:8000/**`). Supabase's built-in email is rate-limited, so set your own SMTP for real users.
4. **Realtime**: after saving data, Laravel broadcasts a "something changed" signal; the browser listens with `@supabase/supabase-js` and reloads the data from Laravel, so access rules stay in Laravel. Enable **Realtime → Settings → Allow public access** and add:
   ```env
   SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   SUPABASE_REALTIME=true
   ```
5. Make sure PHP has `pdo_pgsql`, then run `php artisan config:clear` and `php artisan migrate`.

</details>

## Team

| Member | Contributions |
| --- | --- |
| [@WesleyGoey](https://github.com/WesleyGoey) | Data model (tables, models, enums, factories), event CRUD and pages, event completion, event and procurement status, deadline badge, reviews limited to vendors with accounts, space-insensitive search, profile and password settings, automatic deployment (GitHub Actions), README and Supabase docs |
| [@TanggaRusakk](https://github.com/TanggaRusakk) | Project foundation (Laravel 13, routes), Supabase (Auth, PostgreSQL, Storage, Realtime), email, vendor needs and quotes, top bar navigation, landing page and branding, UI design and responsive layout, vendor business names and unit prices, Gemini Lite |
| [@Kenn-jpg](https://github.com/Kenn-jpg) | Gemini integration, proposal analysis, AI matching and scoring, budget split, deadline risk, AI usage limits, online vendor search (Tavily), vendor accounts and admin approval, vendor pages, per-order vendor reviews, History, per-unit quote prices, sorting and filters |
