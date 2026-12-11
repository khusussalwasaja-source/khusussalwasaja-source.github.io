# Deployment guide

This repository is the application source. The profile text and project cards are deliberately sample content; edit `src/data/portfolio.js` when the real portfolio details are ready.

## 1. Local build

Use Node.js 20.19+ (Node 22 is recommended):

```bash
npm install
npm test
npm run build
npm run dev
```

Vite writes the deployable website to `dist/`. The 3D scene is generated procedurally; no personal portfolio content or third-party 3D model files are included yet.

## 2. Create the Cloudflare Pages project

1. In Cloudflare, open **Workers & Pages → Create → Pages → Connect to Git**.
2. Connect GitHub and select `khusussalwasaja-source/demo1`.
3. Use branch `main`.
4. Framework preset: **Vite**.
5. Build command: `npm run build`.
6. Build output directory: `dist`.
7. Build environment: `NODE_VERSION=22`.
8. Add the Pages Functions D1 binding named **DB** after creating the database below.

A push to the production branch will trigger a production deployment. Other branches can be used for preview deployments.

## 3. Create and bind D1

From a terminal with Wrangler authenticated:

```bash
npx wrangler login
npx wrangler d1 create immersive-city-db
```

Copy the returned database ID into both:
- `wrangler.jsonc`
- `wrangler.cleanup.toml`

Replace `REPLACE_WITH_D1_DATABASE_ID` with the real ID. Do not commit account tokens or API tokens.

Apply the schema to the remote database:

```bash
npx wrangler d1 execute immersive-city-db --remote --file=migrations/0001_initial.sql
```

In the Pages project settings, add a D1 database binding:
- Variable name: `DB`
- Database: `immersive-city-db`

The application expects this exact binding name.

## 4. Configure Turnstile

1. Create a Turnstile widget for the production hostname (for example, `your-project.pages.dev`).
2. Add its **site key** as a Pages build environment variable:
   - `VITE_TURNSTILE_SITE_KEY` = public site key
3. Add the **secret key** as a Pages secret/runtime variable:
   - `TURNSTILE_SECRET` = private secret key
4. Add `TURNSTILE_HOSTNAME` = exact production hostname if you want an additional hostname check.

The site key is public by design. The secret key must never be placed in source files or a `VITE_*` variable. The form is disabled until the public key is present. The server verifies every token with Cloudflare Siteverify.

For preview deployments, either add the preview hostnames to the Turnstile widget or use a separate preview widget and corresponding preview environment variables.

## 5. Configure server-side variables and secrets

Add these to the Pages project runtime settings. Use encrypted secrets for sensitive values:

| Name | Type | Purpose |
|---|---|---|
| `RATE_LIMIT_SALT` | Secret | Random, long value used to hash source IPs for hourly rate limiting |
| `ADMIN_EMAIL` | Variable | Exact email address allowed into the private admin area |
| `CF_ACCESS_TEAM_DOMAIN` | Variable | Access issuer, e.g. `https://your-team.cloudflareaccess.com` |
| `CF_ACCESS_ADMIN_AUD` | Variable | Audience tag for the Access application protecting `/admin*` |
| `CF_ACCESS_API_AUD` | Variable | Audience tag for the Access application protecting `/api/admin/*` |

Also configure `TURNSTILE_SECRET` as a secret as described above. Never commit these values.

## 6. Protect the admin page and admin API

Create two **Self-hosted** applications in Cloudflare Zero Trust → Access:

1. Application hostname/path for `your-project.pages.dev/admin*`.
2. Application hostname/path for `your-project.pages.dev/api/admin/*`.

For each application:
- Add an Allow policy for only the exact email in `ADMIN_EMAIL`.
- Do not add an Everyone/Everyone-else allow policy.
- Copy that application's Audience (AUD) tag into the matching Pages variable.
- Use the same team domain in `CF_ACCESS_TEAM_DOMAIN`.

The Pages middleware independently verifies the Access JWT signature, issuer, audience, and exact email. It fails closed if the JWT or configuration is missing. Do not remove this check or make the D1 binding available to browser code.

**Preview deployments:** create matching Access protection for preview hostnames too, or disable public preview access. Do not assume protecting the production hostname automatically protects every preview URL. Check the Pages access-policy setting for the `pages.dev` domain in your Cloudflare account.

## 7. Deploy the 7-day inbox cleanup Worker

Pages Functions do not run this scheduled cleanup on their own. Deploy the separate Worker configured in `wrangler.cleanup.toml` after replacing its D1 database ID:

```bash
npx wrangler deploy --config wrangler.cleanup.toml
```

The Worker has an hourly Cron Trigger and deletes only unpublished messages older than seven days. Published Q&A entries remain stored; the public API simply returns the latest 25.

## 8. Admin and public routes

- Public answers: `GET /api/answers`
- Anonymous submission: `POST /api/questions`
- Protected inbox: `GET /api/admin/inbox`
- Protected reply/publish: `POST /api/admin/reply`
- Protected delete: `POST /api/admin/delete`
- Admin UI: `/admin/`

Only records with `status = 'published'` are exposed by the public answers endpoint. Admin API routes are protected at the edge and re-check the Access assertion in Pages middleware.

## 9. Updating portfolio content

Edit `src/data/portfolio.js`:
- `name`
- `role`
- `heroCopy`
- `aboutHeading`
- `aboutCopy`
- `projects`

Replace the project placeholders with real content. Do not put private messages, admin credentials, database IDs, or API secrets in this file.

## 10. Current scope and honest limitations

- The city is a procedural 3D foundation with orbit/zoom controls, street/aerial camera presets, animated traffic, pedestrians, clickable buildings, and basic adaptive pixel ratio.
- It is not yet a photorealistic handcrafted city asset pack. High-detail custom GLB models, optimized textures, and a real-world visual identity still need to be supplied and integrated.
- The quality tier is reduced on devices reporting low memory or fewer CPU cores. Performance still needs testing on the target Android devices and browsers.
- No real portfolio details or images have been invented or included.
- The admin app is intentionally inaccessible until Cloudflare Access and the matching environment variables are configured.
