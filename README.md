# Immersive City Portfolio

A mobile-aware interactive 3D portfolio built with Three.js and Vite, with a Cloudflare Pages backend for private Q&A.

## GitHub Pages visual preview

This repository is configured as the account site `khusussalwasaja-source.github.io`.

1. Open **Settings → Pages**.
2. Set **Build and deployment → Source** to **GitHub Actions**.
3. Keep `main` as the default branch.
4. The `Deploy GitHub Pages Preview` workflow builds `dist/` and publishes it.
5. Open [https://khusussalwasaja-source.github.io](https://khusussalwasaja-source.github.io).

The preview includes the static UI and interactive city. It uses Cloudflare's official Turnstile test sitekey, intended for testing only. The widget can be tested, but question submission and admin access are intentionally disabled because GitHub Pages has no server-side Functions, D1 database, or private secret storage.

## Local development

```bash
npm install
npm run dev
npm test
npm run build
```

## Cloudflare production backend

The production backend is provided by Cloudflare Pages Functions and D1. After visual review, connect this same repository to Cloudflare Pages and follow [DEPLOYMENT.md](DEPLOYMENT.md).

Cloudflare production requires:
- D1 binding named `DB`
- Real Turnstile public sitekey in `VITE_TURNSTILE_SITE_KEY`
- Turnstile secret stored as encrypted `TURNSTILE_SECRET`
- Cloudflare Access applications for both admin page and admin API
- `ADMIN_EMAIL`, Access issuer/audience values, and `RATE_LIMIT_SALT`
- Scheduled cleanup Worker for private messages older than seven days

Never put secrets in `src/`, `public/`, `.env.example`, or any `VITE_*` variable.

## Application features

- Explorable procedural 3D city with street/aerial camera presets, drag, zoom, keyboard and touch movement.
- Responsive portfolio sections and editable project placeholders.
- Anonymous Q&A form with Turnstile.
- Private admin dashboard secured server-side on Cloudflare.
- Public feed limited to the 25 newest published answers.

## Current visual scope

The city engine is a procedural Three.js scene, not a handcrafted photorealistic GLB city asset pack. It provides an explorable foundation with buildings, windows, street lamps, moving vehicles and pedestrians. Custom architectural models, environment textures, reflections, and performance validation on target phones remain necessary before calling the visuals photorealistic.

Edit `src/data/portfolio.js` to add your profile, story, and projects.
