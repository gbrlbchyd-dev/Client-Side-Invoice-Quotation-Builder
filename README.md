# LedgerCraft — Client-Side Invoice & Quotation Builder

A zero-backend, privacy-first **Invoice & Quotation Builder** built with **Vue 3.5**, **Pinia 4**, **Tailwind CSS v4**, **TypeScript 6 (strict mode)**, and **Cloudflare Workers Static Assets**.

> **Your data never leaves this browser.** There are no accounts, no analytics trackers, and no backend servers. All documents, drafts, business profiles, compressed logos, and saved clients persist strictly inside your browser's `localStorage`.

---

## Features

- **Dual Document Mode:** Instant toggle between **Invoice** (`INV-`) and **Quotation** (`QT-`), dynamically updating headings, date labels (`Due Date` vs. `Valid Until`), numbering prefixes, and payment terms.
- **Live Split-Screen Workspace:** Collapsible Miller-chunked form cards on the left, live A4 / US Letter printable sheet on the right, and a keyboard-navigable **Edit / Live Preview** tab switcher below `1024px`.
- **Exact Financial Engine (`src/utils/calculations.ts`):** Pure `BigInt` minor-unit and basis-point arithmetic with deterministic half-away-from-zero rounding — eliminates IEEE-754 floating-point drift across fractional quantities, per-line/global discounts (`%` or fixed), inclusive/exclusive VAT/sales tax, and optional shipping.
- **Drafts, Clients & Zero-Account Portability:**
  - Save multiple drafts locally with search, type filter, duplicate, delete + 5-second undo, and one-click **Convert Quotation to Invoice** (`convertedFromId` tracking).
  - Reusable **Business Profile** & **Saved Clients** directory.
  - **Canvas Logo Compression:** Client-side upload (`PNG`, `JPEG`, `WebP`) resized and compressed to `<= 200 KB` base64 (SVG blocked for client-side XSS safety).
  - **Validated JSON Backup & Restore:** One-click `.json` export and strictly validated import with **Merge** or **Replace all** modes.
- **Three Watermark-Free Print Templates:** `Minimal`, `Modern Accent`, and `Classic Bordered` with customizable accent color and live **WCAG 2.2 AA** contrast ratio check.
- **Vector PDF & Print Pipeline:** Primary `@media print` stylesheet supporting **ISO 216 A4** (`210mm × 297mm`) and **US Letter** (`8.5in × 11in`), repeating `<thead>` headers on multi-page prints, and `break-inside: avoid` guards — plus optional lazy-loaded `html2pdf.js` one-click download fallback.
- **Dark Mode Workspace, Crisp White Paper:** Workspace adapts across `System / Light / Dark` via `color-scheme` and `light-dark()` tokens while the printable preview remains isolated (`color-scheme: only light`).

---

## Standards & Applied UX Laws

- **UX Laws:** Jakob's Law (classic invoice hierarchy), Hick's Law (progressive disclosure toggles for line discounts, details, shipping, secondary tax ID, and payment notes), Fitts's Law (`>= 44×44px` mobile touch targets), Proximity & Common Region cards, Miller's Law (5–7 focused fields per card), Doherty Threshold (`< 100 ms` local reactivity, `300 ms` debounced persistence), Tesler's Law (auto-prefix numbering, Net 7/15/30/60 due-date calculation, `Intl.NumberFormat` currency formatting), and Aesthetic-Usability Effect (3 polished print templates).
- **ISO & Accessibility:** ISO 9241-210 human-centered workflow, ISO/IEC 25010:2023 functional accuracy & reliability, ISO 216 paper dimensions, ISO 4217 currency codes (`PHP` default, `USD`, `EUR`, `GBP`, `SGD`, `JPY`, `AUD`, `CAD`, `HKD`, `INR`), ISO 8601 internal `YYYY-MM-DD` dates, WCAG 2.2 AA contrast, native `<details>`, `<dialog>`, `popover="manual"` undo toasts, and `:user-invalid` ↔ ARIA validation.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| UI Framework | Vue `3.5` (`<script setup lang="ts">`) |
| State & Persistence | Pinia `4` (`@vue/devtools-api`) + atomic versioned `localStorage` (`invq:state:v1`) |
| Styling | Tailwind CSS `4` (`@tailwindcss/vite`) + native CSS print stylesheet |
| Build & Type Safety | Vite `8`, TypeScript `6` (`strict: true`, `noUncheckedIndexedAccess: true`), `vue-tsc` |
| Testing | Vitest `5` |
| PDF Fallback | `html2pdf.js` (lazy-loaded via dynamic `import()`) |
| Hosting | Cloudflare Workers Static Assets (`wrangler.jsonc`, SPA routing) |

---

## Project Structure

```text
src/
├── assets/styles/     # main.css (design tokens, dialogs, popovers) & print.css (ISO 216 A4/Letter)
├── components/
│   ├── editor/        # Collapsible sections, LogoUploader, LineItemsSection, TemplateCustomizer
│   ├── layout/        # AppHeader, StickyActionBar, MobileTabSwitcher, QuotaWarningBanner
│   ├── overlays/      # Native <dialog> drawers/modals & popover="manual" ToastRegion
│   └── preview/       # PreviewPane, DocumentSheet, & 3 watermark-free print templates
├── composables/       # useDebouncedPersist, useAccessibleValidation, useLineItemReorder
├── constants/         # ISO 4217 currencies, template presets, sample invoice factory
├── stores/            # Pinia 4 setup stores (useDocumentStore, useProfileStore, useUiStore)
├── types/             # Strict domain & persistence interfaces
└── utils/             # calculations, formatting, colorContrast, storage, backupSchema, imageCompression, pdfExport
tests/                 # Vitest unit suites (calculations, formatting, colorContrast, storage, backupSchema, pdfExport)
```

---

## Local Development & Verification

Requires **Node.js >= 22.12** and **pnpm**.

```bash
pnpm install
pnpm dev          # Start Vite dev server
pnpm typecheck    # Strict vue-tsc --noEmit
pnpm test         # Run all Vitest unit suites
pnpm build        # Production build to ./dist/
pnpm cf:dry-run   # Validate wrangler.jsonc & static asset packaging
```

---

## Cloudflare Workers Deployment

Configured via [`wrangler.jsonc`](./wrangler.jsonc) using **Workers Static Assets** with SPA fallback:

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

Deploy with:

```bash
pnpm build && pnpm exec wrangler deploy
```

---

## Privacy & Security Model

- **Local-only storage:** Data resides under `invq:state:v1` and `invq:theme` in `localStorage`. Corrupted payloads are backed up best-effort to `invq:corrupted-backup` before recovering cleanly.
- **No unsafe HTML:** Zero `v-html` usage anywhere in templates.
- **Logo & JSON hardening:** Logo uploads are rasterized via Canvas to `PNG`/`JPEG`/`WebP` (`<= 200 KB` base64); `image/svg+xml`, remote URLs, and `javascript:` URIs are strictly rejected by `validateBackupPayload`.