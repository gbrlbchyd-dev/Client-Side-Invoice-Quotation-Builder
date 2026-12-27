# LedgerCraft — Client-Side Invoice & Quotation Builder

A zero-backend, privacy-first **Invoice & Quotation Builder** built with **Vue 3.5**, **Pinia 4**, **Tailwind CSS v4**, **TypeScript 6 (strict mode)**, and **Cloudflare Workers Static Assets**.

> **Your data never leaves this browser.** There are no accounts, no analytics trackers, and no backend servers. All documents, drafts, business profiles, compressed logos, and saved clients persist strictly inside your browser's `localStorage`.

---

## Features

- **Dual Document Mode:** Instant toggle between **Invoice** (`INV-`) and **Quotation** (`QT-`), dynamically updating headings, date labels (`Due Date` vs. `Valid Until`), numbering prefixes, and payment terms.
- **Editorial Split-Screen Workspace:** Warm-paper light default and true neutral zinc dark mode (`IBM Plex Sans` UI & `IBM Plex Mono` tabular numerics), flat horizontal `border-b` form sections, tight 4-column ledger-header metadata strip, live A4 / US Letter preview on the right, and a sliding-underline **Edit Form | Live Preview** tab switcher below `1024px`.
- **Exact Financial Engine (`src/utils/calculations.ts`):** Pure `BigInt` minor-unit and basis-point arithmetic with deterministic half-away-from-zero rounding — eliminates IEEE-754 floating-point drift across fractional quantities, currency precision switches (`PHP`/`USD` ↔ `JPY`), per-line/global discounts (`%` or fixed), inclusive/exclusive VAT/sales tax, and optional shipping.
- **Drafts, Clients & Zero-Account Portability:**
  - Save multiple drafts locally with search, type filter, duplicate, delete + 5-second undo (including single line-item delete undo), and one-click **Convert Quotation to Invoice** (`convertedFromId` tracking, preserving terms preset and syncing active edits).
  - Reusable **Business Profile** & **Saved Clients** directory.
  - **Compact Canvas Logo Upload & Deduplication:** Client-side upload (`PNG`, `JPEG`, `WebP`) resized/compressed to `<= 200 KB` base64 (SVG blocked for XSS safety) and deduplicated in `localStorage` so drafts sharing the profile logo only store the image once.
  - **Validated JSON Backup & Restore:** One-click `.json` export and strictly validated import with immediate storage flush and **Merge** or **Replace all** modes.
- **Three Watermark-Free Print Templates:** `Minimal`, `Modern Accent`, and `Classic Bordered` with consistent billing terminology, customizable accent color, live **WCAG 2.2 AA** contrast check, and gross subtotal/line-discount breakdown when line discounts are active.
- **Vector PDF & Print Pipeline:** Primary `@media print` stylesheet supporting **ISO 216 A4** (`210mm × 297mm`) and **US Letter** (`8.5in × 11in`), repeating `<thead>` headers, `box-decoration-break: clone` for bordered frames, and `break-inside: avoid` guards — plus lazy-loaded `html2pdf.js` fallback (automatically revealing mobile preview before capture).
- **Dark Mode Workspace, Crisp White Paper:** Workspace adapts across `System / Light / Dark` via `color-scheme` and `light-dark()` tokens while the printable preview remains isolated (`color-scheme: only light`).

---

## Standards & Applied UX Laws

- **UX Laws:** Jakob's Law (classic invoice hierarchy), Hick's Law (progressive disclosure toggles for line discounts, details, shipping, secondary tax ID, and payment notes), Fitts's Law (`>= 44×44px` mobile touch targets), Law of Proximity & Horizontal Hairline Separation, Miller's Law (5–7 focused fields per section), Doherty Threshold (`< 100 ms` local reactivity, `300 ms` debounced persistence), Tesler's Law (auto-prefix numbering, Net 7/15/30/60 due-date calculation, `Intl.NumberFormat` currency formatting), and Aesthetic-Usability Effect (3 polished print templates).
- **ISO & Accessibility:** ISO 9241-210 human-centered workflow, ISO/IEC 25010:2023 functional accuracy & reliability, ISO 216 paper dimensions, ISO 4217 currency codes (`PHP` default, `USD`, `EUR`, `GBP`, `SGD`, `JPY`, `AUD`, `CAD`, `HKD`, `INR`), ISO 8601 internal `YYYY-MM-DD` dates, WCAG 2.2 AA contrast (verified across light/dark workspace and printable templates), native `<details>`, `<dialog>`, `popover="manual"` undo toasts, and `:user-invalid` ↔ ARIA validation.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| UI Framework | Vue `3.5` (`<script setup lang="ts">`) |
| State & Persistence | Pinia `4` (`@vue/devtools-api`) + atomic versioned `localStorage` (`invq:state:v1`) with logo deduplication |
| Styling & Typography | Tailwind CSS `4` (`@tailwindcss/vite`), `IBM Plex Sans` / `IBM Plex Mono`, native CSS print stylesheet |
| Build & Type Safety | Vite `8`, TypeScript `6` (`strict: true`, `noUncheckedIndexedAccess: true`), `vue-tsc` |
| Testing & CI | Vitest `5` + GitHub Actions (`.github/workflows/ci.yml`) |
| PDF Fallback | `html2pdf.js` (lazy-loaded via dynamic `import()`, `useCORS: false`) |
| Hosting & Headers | Cloudflare Workers Static Assets (`wrangler.jsonc`, SPA routing, `public/_headers` CSP) |

---

## Project Structure

```text
public/
├── _headers           # Cloudflare Workers security headers & strict CSP
├── favicon.svg
└── theme-init.js      # External FOUC-free theme bootstrap (script-src 'self')
src/
├── assets/styles/     # main.css (editorial tokens, dialogs, popovers) & print.css (ISO 216 A4/Letter)
├── components/
│   ├── editor/        # Flat collapsible sections, compact LogoUploader, LineItemsSection, TemplateCustomizer
│   ├── layout/        # AppHeader, StickyActionBar (+ mobile More menu), MobileTabSwitcher, QuotaWarningBanner
│   ├── overlays/      # Native <dialog> drawers/modals & popover="manual" ToastRegion
│   └── preview/       # PreviewPane, DocumentSheet, & 3 watermark-free print templates
├── composables/       # useDebouncedPersist, useAccessibleValidation, useLineItemReorder
├── constants/         # ISO 4217 currencies, template presets, sample invoice factory
├── stores/            # Pinia 4 setup stores (useDocumentStore, useProfileStore, useUiStore)
├── types/             # Strict domain & persistence interfaces
└── utils/             # calculations, formatting, colorContrast, storage, backupSchema, imageCompression, pdfExport
tests/                 # Vitest suites (calculations, formatting, colorContrast, storage, backupSchema, pdfExport, documentStore)
```

---

## Local Development & CI Verification

Requires **Node.js >= 22.12** and **pnpm**.

```bash
pnpm install
pnpm dev          # Start Vite dev server
pnpm typecheck    # Strict vue-tsc --noEmit
pnpm test         # Run all Vitest unit suites
pnpm build        # Production build to ./dist/
pnpm cf:dry-run   # Validate wrangler.jsonc & static asset packaging
```

Every push to `main` and every pull request runs all four verification checks (`typecheck`, `test`, `build`, `cf:dry-run`) in [`.github/workflows/ci.yml`](./.github/workflows/ci.yml).

---

## Cloudflare Workers Deployment

Configured via [`wrangler.jsonc`](./wrangler.jsonc) using **Workers Static Assets** with SPA fallback and [`public/_headers`](./public/_headers) for security headers:

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "client-side-invoice-quotation-builder",
  "compatibility_date": "2026-12-26",
  "assets": {
    "directory": "./dist/",
    "not_found_handling": "single-page-application"
  }
}
```

Deploy manually with `pnpm build && pnpm exec wrangler deploy`, or connect the repo to **Cloudflare Workers Builds** using build command `npm run build` and deploy command `npx wrangler deploy` (or `pnpm` once a `pnpm-lock.yaml` is committed).

---

## Privacy & Security Model

- **Local-only billing data:** Documents, drafts, clients, and logos stay strictly inside `localStorage` under `invq:state:v1` and `invq:theme`. Corrupted payloads are backed up best-effort under `invq:corrupted-backup` (capped at `~200 KB` UTF-16) and cleared on notice dismissal or JSON backup export.
- **External fonts note:** `IBM Plex Sans` and `IBM Plex Mono` stylesheets load from Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`) for typography; no invoice or client data is ever included in those requests.
- **No unsafe HTML & strict CSP:** Zero `v-html` usage, external `public/theme-init.js` bootstrap enabling `script-src 'self'`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and `Permissions-Policy`.
- **Logo & JSON hardening:** Logo uploads are rasterized via Canvas to `PNG`/`JPEG`/`WebP` (`<= 200 KB` base64); `image/svg+xml`, remote URLs, extreme quantities (`> 1e9`), and `javascript:` URIs are strictly rejected by `validateBackupPayload`.