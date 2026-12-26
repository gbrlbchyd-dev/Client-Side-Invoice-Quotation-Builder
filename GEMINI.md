# GEMINI.md — Repository Engineering Guidelines

## Project Overview
Zero-backend, local-first **Client-Side Invoice & Quotation Builder** deployed as Cloudflare Workers static assets.

- **Core Stack:** Vue 3.5 (`<script setup lang="ts">`), Vite 8, TypeScript 6 (strict mode), Tailwind CSS v4 (`@tailwindcss/vite`), Pinia 4 (`@vue/devtools-api`), Vitest.
- **Persistence:** Atomic versioned `localStorage` envelope (`invq:state:v1`) with 300 ms debounced auto-save, `QuotaExceededError` guards, corrupted JSON recovery, and validated JSON backup/restore. Theme key: `invq:theme`.
- **PDF & Print:** Native `@media print` vector output (ISO 216 A4 & US Letter) primary, optional lazy-loaded `html2pdf.js` fallback.
- **Hosting:** Cloudflare Workers Static Assets (`wrangler.jsonc`, `compatibility_date: "2026-12-26"`, `assets.directory: "./dist/"`, `assets.not_found_handling: "single-page-application"`).

## Strict Repository Rules
1. Follow `.antigravityignore`: never scan `node_modules/`, `dist/`, or `.wrangler/`.
2. Do not commit `node_modules/`, `dist/`, `.wrangler/`, or unnecessary lockfile churn.
3. Use Conventional Commits (`chore:`, `feat:`, `fix:`, `test:`, `docs:`, `refactor:`).
4. Keep changes minimal and scoped strictly to the active build phase.

## Architecture & Quality Standards
- **Financial Arithmetic:** Store monetary amounts as integer minor units (e.g., centavos/cents, whole yen) and rates/percentage discounts as basis points (`1% = 100 bps`). All calculations live in pure functions in `src/utils/calculations.ts` using `BigInt` intermediate arithmetic and deterministic half-away-from-zero rounding.
- **Dates & Currencies:** Store dates internally as ISO 8601 (`YYYY-MM-DD`). Format currencies with ISO 4217 codes via `Intl.NumberFormat`.
- **Security (Client-Side):** No `v-html` or unsafe HTML interpolation. Validate imported JSON with strict runtime type guards (`src/utils/backupSchema.ts`). Rasterize/compress logo uploads via Canvas (≤ 200 KB base64).
- **Accessibility & Modern Web:** Target WCAG 2.2 AA (≥ 4.5:1 text contrast), `≥ 44×44px` touch targets on mobile primary actions, native `<details>`/`<summary>`, `<dialog>`, `popover="manual"` toasts, `:user-invalid` synced to `aria-invalid`, and isolated `color-scheme: only light` on the printable paper sheet.
- **TypeScript:** Keep `strict: true` and `noUncheckedIndexedAccess: true` enabled. Keep `typescript` on `6.x` until `vue-tsc` supports TypeScript 7 natively.

## Commands
- `pnpm dev` — start Vite dev server
- `pnpm typecheck` — run `vue-tsc --noEmit`
- `pnpm test` — run `vitest run`
- `pnpm build` — run `vite build` into `./dist/`
- `pnpm exec wrangler deploy --dry-run` — validate `wrangler.jsonc` and static asset packaging
