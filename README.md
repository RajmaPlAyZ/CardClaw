# ![CardClaw Logo](./public/cardclaw-icon.svg) CardClaw

CardClaw is an exhibition lead capture and management app built for trade shows, expos, and booth teams. It helps staff capture visitor details quickly, scan business cards with OCR, qualify leads, track product interest, analyze performance, and export data.

## Screenshots

### Dashboard
![CardClaw Dashboard](./public/icons/screenshot-wide.png)

### Mobile View
![CardClaw Mobile View](./public/icons/screenshot-mobile.png)

## Overview

CardClaw provides an end-to-end workflow for event lead handling:

- Capture leads manually or by scanning business cards
- Auto-fill lead details using Azure OCR
- Classify leads as `Hot`, `Warm`, or `Cold`
- Track product interest per lead
- Manage leads in a searchable, filterable dashboard
- View real-time analytics
- Export lead and product data

## Workflow

```mermaid
flowchart TD
    A[Visitor arrives at booth] --> B[Intake Portal]
    B --> C{Capture method}
    C -->|Scan business card| D[Camera Scanner]
    C -->|Manual entry| E[Lead Form]
    D --> F[Azure OCR Extraction]
    F --> E
    E --> G[Assign Product Interest]
    G --> H[Set Lead Status]
    H --> I[Save to Convex]
    I --> J[Leads Table]
    I --> K[Analytics Dashboard]
    I --> L[Export CSV or JSON]
```

## Architecture

```mermaid
flowchart TD
    UI[Next.js App Router UI] --> AUTH[Clerk Authentication]
    UI --> API[Next.js OCR API Route]
    UI --> DB[Convex Realtime Backend]
    API --> IMG[Sharp Image Processing]
    IMG --> OCR[Azure Document Intelligence]
    OCR --> API
    DB --> LEADS[(Leads Table)]
    DB --> PRODUCTS[(Products Table)]
    LEADS --> UI
    PRODUCTS --> UI
```

## Tech Stack

| Technology | Purpose |
|---|---|
| ![Next.js](./public/next.svg) `Next.js 16` | App framework |
| `React 19` | UI library |
| `TypeScript` | Language |
| `Tailwind CSS 4` | Styling |
| `shadcn` + custom UI | Component system |
| `Clerk` | Authentication |
| `Convex` | Backend, database, realtime sync |
| `Recharts` | Analytics and charts |
| `@tanstack/react-table` | Lead table |
| `lucide-react` | Icons |
| `sonner` | Toast notifications |
| `sharp` | OCR image preprocessing |
| `Azure Document Intelligence` | Business card OCR |

## Current Features

### Authentication
- Sign in and sign up with `Clerk`
- Protected dashboard routes
- User-specific data access

### Lead Capture
- Manual lead entry form
- Business card scanning with device camera
- OCR-powered field extraction using Azure Document Intelligence
- Front/back camera switching
- High-resolution capture mode
- OCR auto-fill for:
  - name
  - company
  - designation
  - email
  - phone
  - website
  - address fields
- Lead qualification with `Hot`, `Warm`, and `Cold`
- Product interest selection
- Notes field
- Validation for required fields

### Lead Management
- View all leads in a table
- Search leads globally
- Filter by:
  - status
  - source
  - product
  - date range
- Sort by multiple columns
- Edit leads in a side sheet
- Delete individual leads
- Bulk select and bulk delete leads
- Copy lead email and phone
- Export selected, filtered, or all leads as CSV
- Toggle visible table columns

### Analytics
- Dashboard KPI cards
- Total leads tracking
- Hot / warm / cold lead distribution
- OCR-scanned lead tracking
- Lead ingestion chart over time
- Leads by status chart
- Leads by product chart
- Leads by source chart

### Products
- Per-user product catalog
- Add, edit, and delete products
- Product descriptions
- Seed default products
- Import products from CSV or JSON
- Export products as CSV or JSON

### Export
- Export leads as CSV
- Export leads as JSON
- Choose which fields to export
- Filter export by lead status and source

### Account
- Profile page
- Edit first and last name
- Settings page
- Password / 2FA management via Clerk
- Sign out and sign out all devices

## Feature Map

```mermaid
mindmap
  root((CardClaw))
    Authentication
      Sign in
      Sign up
      Protected routes
    Intake Portal
      Manual lead entry
      Camera scanner
      Azure OCR
      Auto-fill fields
      Lead qualification
    Leads
      Search
      Filter
      Sort
      Edit
      Delete
      Bulk actions
      CSV export
    Analytics
      KPI cards
      Ingestion chart
      Status chart
      Product chart
      Source chart
    Products
      Add
      Edit
      Delete
      Import
      Export
      Default seed
    Export
      CSV
      JSON
      Field selection
    Account
      Profile
      Settings
      Security
```

## Project Structure

```text
CardClaw/
├── app/                 # Next.js routes and API routes
│   ├── api/ocr/         # OCR endpoint
│   ├── dashboard/       # Dashboard pages
│   ├── sign-in/         # Clerk sign-in route
│   └── sign-up/         # Clerk sign-up route
├── components/          # UI and feature components
├── convex/              # Convex schema and backend functions
├── hooks/               # React hooks
├── lib/                 # Shared utilities
├── public/              # Static assets, icons, screenshots
└── README.md
```

## Routes

- `/` → redirects to `/dashboard`
- `/dashboard`
- `/dashboard/intake`
- `/dashboard/leads`
- `/dashboard/analytics`
- `/dashboard/products`
- `/dashboard/export`
- `/dashboard/profile`
- `/dashboard/settings`
- `/sign-in`
- `/sign-up`

## Environment Variables

Create a `.env.local` file with the required values.

### Clerk
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `CLERK_SECRET_KEY`
- `CLERK_JWT_ISSUER_DOMAIN`

### Convex
- `NEXT_PUBLIC_CONVEX_URL`

### Azure OCR
- `AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT`
- `AZURE_DOCUMENT_INTELLIGENCE_KEY`

## Getting Started

Install dependencies and run the development server:

```bash
npm run dev
```

Or if you use Bun:

```bash
bun dev
```

Then open:

```text
http://localhost:3000
```

## Available Scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
```

## Backend Notes

### Convex tables
- `leads`
- `products`

### Lead fields
A lead currently stores:
- contact info
- address info
- product interest
- lead status
- notes
- source (`OCR` vs manual via boolean flag)

### Product fields
A product currently stores:
- `value`
- `label`
- `description`

## OCR Notes

The OCR flow uses Azure Document Intelligence business card parsing.

The app:
- captures an image from the browser camera
- preprocesses the image with `sharp`
- resizes/compresses it to fit Azure limits
- submits it to Azure Document Intelligence
- polls for results
- parses extracted business card fields

If Azure is not configured, OCR requests return an error response indicating the missing environment variables.

## Current Limitations

- The `Help` link in the sidebar is currently a placeholder
- Notification toggles in settings are currently UI-only and not persisted
- Some analytics values are presentation-oriented rather than fully business-derived

## Summary

CardClaw is a focused lead capture dashboard for exhibitions and trade shows. Its core workflow is:

**capture → qualify → manage → analyze → export**

It combines authenticated access, real-time Convex data, OCR-assisted intake, analytics, and export tooling into a single operator-friendly dashboard.
