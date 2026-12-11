# Deployment guide

This repository is the application source. Profile text and project cards are sample content; edit `src/data/portfolio.js` when the real portfolio details are ready.

## 1. Local build

Use Node.js 20.19+ (Node 22 recommended):

```bash
npm install
npm test
npm run build
npm run dev
```

Vite writes the site to `dist/`.

## 2. Create Cloudflare Pages

1. Open Cloudflare **Workers & Pages → Create → Pages → Connect to Git**.
2. Connect GitHub and select `khusussalwasaja-source/demo1`.
3. Production branch: `main`.
4. Framework preset: **Vite**.
5. Build command: `npm run build`.
6. Build output directory: `dist`.
7. Build environment variable: `NODE_VERSION=22`.
8. Add the D1 binding named **DB** after creating the database below.

Every push to `main` can trigger a production build. Other branches can be deployed as previews.

## 3. Create and bind D1

From a terminal with Wrangler authenticated:

```bash
npx wrangler login
npx wrangler d1 create immersive-city-db
```

Copy the returned database ID into both `wrangler.jsonc` and `wrangler.cleanup.toml`, replacing `REPLACE_WITH_D1_DATABASE_ID`.

Apply the schema:

```bash
npx wrangler d1 execute immersive-city-db --remote --file=migrations/0001_initial.sql
```

In Pages project settings add a D1 database binding:
- Variable name: `DB`
- Database: `immersive-city-db`

## 4. Configure Turnstile

1. Create a Turnstile widget for your production hostname (for example, `your-project.pages.dev`).
2. Add its public site key as the Pages build variable `VITE_TURNSTILE_SITE_KEY`.
3. Add the secret key as the encrypted Pages secret `TURNSTILE_SECRET`.
4. Optionally set `TURNSTILE_HOSTNAME` to the exact production hostname.

The site key is public. The secret key must never be put in source files or a `VITE_*` variable. The server verifies each token through Cloudflare Siteverify. The form remains disabled until the public site key is configured.

For preview deployments, allow the preview hostnames in the widget or configure a separate preview widget and matching preview variables.

## 5. Configure runtime variables and secrets

Set these in Pages project runtime settings:

| Name | Type | Purpose |
|---|---|---|
| `RATE_LIMIT_SALT` | Secret | Long random salt used to hash sender IPs |
| `ADMIN_EMAIL` | Variable | Exact email allowed into the private admin area |
| `CF_ACCESS_TEAM_DOMAIN` | Variable | Access issuer, e.g. `https://your-team.cloudflareaccess.com` |
| `CF_ACCESS_ADMIN_AUD` | Variable | Audience tag for the Access app protecting `/admin*` |
| `CF_ACCESS_API_AUD` | Variable | Audience tag for the Access app protecting `/api/admin/*` |

Also set `TURNSTILE_SECRET` as a secret. Never commit secret values.

## 6. Protect both admin routes with Cloudflare Access

Create two **Self-hosted** applications under Cloudflare Zero Trust → Access:

1. `your-project.pages.dev/admin*`
2. `your-project.pages.dev/api/admin/*`

For each app:
- Add an Allow policy for only the exact address in `ADMIN_EMAIL`.
- Do not add an Everyone allow rule.
- Copy the app's Audience (AUD) tag into the corresponding Pages variable.
- Use the same team domain in `CF_ACCESS_TEAM_DOMAIN`.

The Pages middleware independently validates the JWT signature, issuer, audience, and exact email. It fails closed if configuration or the Access assertion is missing.

**Preview deployments:** protect preview hostnames too, or disable public preview access. Do not assume production hostname protection automatically covers preview URLs. Check the Pages access-policy setting for the `pages.dev` domain in your Cloudflare account.

## 7. Deploy the seven-day inbox cleanup Worker

Pages Functions do not run this scheduled cleanup by themselves. After replacing the D1 ID in `wrangler.cleanup.toml`, deploy the separate Worker:

```bash
npx wrangler deploy --config wrangler.cleanup.toml
```

It runs hourly and deletes only unpublished messages older than seven days. Published Q&A is retained; the public API returns only the latest 25 published entries.

## 8. Routes

- Public feed: `GET /api/answers`
- Anonymous submission: `POST /api/questions`
- Private inbox: `GET /api/admin/inbox`
- Reply/publish: `POST /api/admin/reply`
- Delete: `POST /api/admin/delete`
- Admin UI: `/admin/`

Only rows with `status = 'published'` are returned by the public feed.

## 9. Add your portfolio data

Edit `src/data/portfolio.js`: name, role, hero copy, about copy, and project cards. Do not put private messages, admin credentials, database IDs, or API secrets there.

## 10. Scope and limitations

- The city is a procedural Three.js foundation with orbit/zoom, street/aerial camera presets, moving traffic, pedestrians, clickable buildings, and a basic adaptive pixel-ratio tier.
- This is not yet a photorealistic handcrafted city asset pack. Custom high-detail GLB models, optimized textures, and a real-world visual identity still need to be supplied and integrated.
- Performance must still be checked on the actual target Android phones and browsers.
- No real portfolio details or personal images have been invented.
- Admin access stays closed until Cloudflare Access and the matching environment variables are configured.
