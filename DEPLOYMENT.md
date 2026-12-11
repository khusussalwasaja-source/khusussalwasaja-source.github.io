# Deployment and test guide

## A. GitHub Pages visual test

The repository must be named exactly `khusussalwasaja-source.github.io` for the root URL `https://khusussalwasaja-source.github.io/`. It has already been renamed.

1. Open repository **Settings → Pages**.
2. Under **Build and deployment**, choose **GitHub Actions** as the source.
3. Keep `main` as the default branch.
4. Open the **Actions** tab and select **Deploy GitHub Pages Preview**.
5. Wait for the workflow to complete, then open `https://khusussalwasaja-source.github.io/`.

The repository is public, which is required for GitHub Pages on GitHub Free personal accounts. GitHub Pages is a static host: it publishes `dist/` and does not run Cloudflare Pages Functions or provide D1/private secrets.

### Turnstile on the GitHub Pages preview

The GitHub Actions workflow builds with:
- `VITE_SITE_MODE=github-pages`
- Test sitekey: `1x00000000000000000000AA`

This official Cloudflare test key always passes and is intended for testing only. GitHub Pages does not run Siteverify, so the Q&A submit button stays disabled and no message is sent or stored. The admin UI is also intentionally inactive on the static preview.

Never use test credentials in production. Never put a Turnstile secret in a GitHub Pages build.

Official GitHub Pages references:
- https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
- https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## B. Cloudflare Pages production

After reviewing the visuals, connect this same GitHub repository to Cloudflare Pages:

1. Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
2. Select `khusussalwasaja-source/khusussalwasaja-source.github.io`.
3. Production branch: `main`.
4. Build command: `npm install && npm run build`.
5. Build output directory: `dist`.
6. Add build variable `VITE_SITE_MODE=cloudflare`.
7. Add the real Turnstile sitekey as build variable `VITE_TURNSTILE_SITE_KEY`.
8. Add D1 binding named `DB`.

The `functions/` directory is processed by Cloudflare Pages, not GitHub Pages. The backend is available only on the Cloudflare deployment.

## C. Create and bind D1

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

## D. Configure production Turnstile

1. Create a Turnstile widget in Cloudflare for the actual production hostname (e.g. `your-project.pages.dev`).
2. Set its sitekey as Pages **build** variable `VITE_TURNSTILE_SITE_KEY`.
3. Set its secret key as encrypted Pages **runtime secret** `TURNSTILE_SECRET`.
4. Set `TURNSTILE_HOSTNAME` to the exact production hostname.
5. Confirm the sitekey and secret are from the same production widget.

The sitekey is public and embedded in the browser bundle. The secret is private and must never use a `VITE_*` name or be committed. The browser receives a token; the Pages Function verifies it with Cloudflare Siteverify before writing a message to D1.

Official Cloudflare references:
- https://developers.cloudflare.com/turnstile/get-started/
- https://developers.cloudflare.com/turnstile/troubleshooting/testing/

## E. Configure runtime secrets and variables

Set these on the Cloudflare Pages project:

| Name | Type | Purpose |
|---|---|---|
| `TURNSTILE_SECRET` | Secret | Private Siteverify key |
| `RATE_LIMIT_SALT` | Secret | Random long salt used to hash sender IPs |
| `ADMIN_EMAIL` | Variable | Exact account email allowed into the private admin area |
| `CF_ACCESS_TEAM_DOMAIN` | Variable | Access issuer, e.g. `https://your-team.cloudflareaccess.com` |
| `CF_ACCESS_ADMIN_AUD` | Variable | Audience for the Access application protecting `/admin*` |
| `CF_ACCESS_API_AUD` | Variable | Audience for the Access application protecting `/api/admin/*` |
| `TURNSTILE_HOSTNAME` | Variable | Exact production site hostname |

Use encrypted secrets for `TURNSTILE_SECRET` and `RATE_LIMIT_SALT`. Never commit these values.

## F. Protect both admin page and admin API

Create two **Self-hosted** applications under Cloudflare Zero Trust → Access:

1. `your-project.pages.dev/admin*`
2. `your-project.pages.dev/api/admin/*`

For each:
- Add an Allow policy only for the exact email in `ADMIN_EMAIL`.
- Do not add an Everyone allow rule.
- Copy its Audience (AUD) tag into the matching Pages variable.
- Use the same team domain in `CF_ACCESS_TEAM_DOMAIN`.

The Pages middleware independently verifies the Access JWT signature, issuer, audience, and exact email, and fails closed if anything is missing. Protect preview deployments too or disable public preview access.

## G. Scheduled inbox cleanup

Pages Functions do not run the scheduled cleanup by themselves. After replacing the D1 database ID in `wrangler.cleanup.toml`, deploy the separate Worker:

```bash
npx wrangler deploy --config wrangler.cleanup.toml
```

It runs hourly and deletes only unpublished inbox messages older than seven days. Published answers stay in D1; the public API returns the latest 25.

## H. Routes

- Public feed: `GET /api/answers`
- Anonymous question: `POST /api/questions`
- Private inbox: `GET /api/admin/inbox`
- Reply/publish: `POST /api/admin/reply`
- Delete: `POST /api/admin/delete`
- Admin UI: `/admin/`

Only rows with `status = 'published'` are returned to the public feed.

## I. Add portfolio data

Edit `src/data/portfolio.js` for your real name, bio, story, and project cards. No personal portfolio details have been invented.

## J. Current visual and device limits

The city is a procedural Three.js scene, not yet a photorealistic hand-authored asset pack. It includes city blocks between roads, windows, street lamps, moving vehicles and pedestrians, click targets, and street/aerial navigation. Mobile devices use reduced scene density and render pixel ratio. Actual smoothness and thermal behavior still need to be checked on the target Android phone.
