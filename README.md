# Immersive City Portfolio

A mobile-conscious, full-screen 3D city portfolio starter built with Three.js, Vite, Cloudflare Pages Functions, D1, Turnstile, and Cloudflare Access.

## Status

This repository contains the application foundation and deployment scaffolding. Portfolio copy, project details, images, and branding are intentionally placeholders so they can be added later without rewriting the app.

## Local development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

The production site is generated in `dist/`.

## Cloudflare setup

See [DEPLOYMENT.md](DEPLOYMENT.md) for the complete setup checklist. The Pages project needs a D1 binding named `DB`, the Turnstile secret, Cloudflare Access configuration, and public build variable `VITE_TURNSTILE_SITE_KEY`. Never put private secrets in `src/`, `public/`, or any `VITE_` variable.

## Security model

- Only published Q&A is returned by the public API.
- Admin routes are protected by Cloudflare Access and a server-side JWT/email check.
- Turnstile tokens are verified server-side.
- Anonymous submissions are rate-limited using a salted IP digest.
- A separate scheduled Worker removes private, unpublished inbox entries older than seven days.
- The public answer feed returns at most 25 newest published entries.

The admin inbox and database are never exposed directly to browser code.
