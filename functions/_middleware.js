import { createRemoteJWKSet, jwtVerify } from "jose";
import { json } from "./_utils.js";

let cachedIssuer = "";
let cachedJwks;

function getIssuer(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  return raw.startsWith("https://") ? raw.replace(/\/$/, "") : `https://${raw.replace(/\/$/, "")}`;
}

export async function onRequest({ request, env, next }) {
  const pathname = new URL(request.url).pathname;
  const adminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  const adminApi = pathname === "/api/admin" || pathname.startsWith("/api/admin/");
  if (!adminPage && !adminApi) return next();

  const issuer = getIssuer(env.CF_ACCESS_TEAM_DOMAIN);
  const audience = adminApi ? env.CF_ACCESS_API_AUD : env.CF_ACCESS_ADMIN_AUD;
  const allowedEmail = String(env.ADMIN_EMAIL || "").trim().toLowerCase();
  const assertion = request.headers.get("Cf-Access-Jwt-Assertion");

  // Fail closed. Missing secrets/configuration must never open the private area.
  if (!issuer || !audience || !allowedEmail || !assertion) {
    return json({ error: "This private area is not configured or access was denied." }, 403);
  }

  try {
    if (!cachedJwks || cachedIssuer !== issuer) {
      cachedIssuer = issuer;
      cachedJwks = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
    }
    const { payload } = await jwtVerify(assertion, cachedJwks, {
      issuer,
      audience
    });
    const email = String(payload.email || "").trim().toLowerCase();
    if (!email || email !== allowedEmail) {
      return json({ error: "This account is not allowed to access the private area." }, 403);
    }

    const response = await next();
    const headers = new Headers(response.headers);
    headers.set("Cache-Control", "private, no-store, max-age=0");
    headers.set("Pragma", "no-cache");
    headers.set("X-Content-Type-Options", "nosniff");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  } catch {
    return json({ error: "Access verification failed." }, 403);
  }
}
