import { hashSender, json, readJson, validateQuestion, verifyTurnstile } from "../_utils.js";

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: "The message service is not configured." }, 503);
  if (!env.TURNSTILE_SECRET || !env.RATE_LIMIT_SALT) {
    return json({ error: "The message service is not configured yet." }, 503);
  }

  const body = await readJson(request);
  if (!body) return json({ error: "Invalid request body." }, 400);
  const question = validateQuestion(body.question);
  if (!question) return json({ error: "Please enter a question between 10 and 2,000 characters." }, 400);
  if (typeof body.turnstileToken !== "string" || body.turnstileToken.length > 4096) {
    return json({ error: "Please complete the anti-spam verification." }, 400);
  }

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const verification = await verifyTurnstile(body.turnstileToken, env.TURNSTILE_SECRET, ip);
  if (!verification.success) {
    return json({ error: "Anti-spam verification failed. Please try again." }, 400);
  }
  if (env.TURNSTILE_HOSTNAME && verification.hostname !== env.TURNSTILE_HOSTNAME) {
    return json({ error: "The verification was not issued for this website." }, 400);
  }

  const senderHash = await hashSender(ip, env.RATE_LIMIT_SALT);
  const count = await env.DB.prepare(
    "SELECT COUNT(*) AS total FROM messages WHERE sender_hash = ? AND created_at >= datetime('now', '-1 hour')"
  ).bind(senderHash).first();

  if ((count?.total || 0) >= 3) {
    return json({ error: "You've reached the hourly question limit. Please try again later." }, 429);
  }

  await env.DB.prepare(
    "INSERT INTO messages (question, status, sender_hash, created_at, expires_at) VALUES (?, 'pending', ?, datetime('now'), datetime('now', '+7 days'))"
  ).bind(question, senderHash).run();

  return json({ ok: true, message: "Your question was sent privately." }, 201);
}

export function onRequestGet() {
  return json({ error: "Method not allowed." }, 405, { Allow: "POST" });
}
