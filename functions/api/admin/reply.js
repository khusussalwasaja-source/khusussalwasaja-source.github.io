import { isSameOrigin, json, readJson, validateAnswer } from "../../_utils.js";

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return json({ error: "Invalid request origin." }, 403);
  if (!env.DB) return json({ error: "Database is not configured." }, 503);
  const body = await readJson(request);
  const id = Number(body?.id);
  const answer = validateAnswer(body?.answer);
  const publish = body?.publish === true;
  if (!Number.isSafeInteger(id) || id < 1) return json({ error: "Invalid message ID." }, 400);
  if (!answer) return json({ error: "An answer between 2 and 5,000 characters is required." }, 400);

  const result = await env.DB.prepare(
    "UPDATE messages SET answer = ?, status = ?, published_at = CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END, expires_at = CASE WHEN ? = 1 THEN NULL ELSE datetime(created_at, '+7 days') END WHERE id = ?"
  ).bind(answer, publish ? "published" : "answered", publish ? 1 : 0, publish ? 1 : 0, id).run();

  if (!result.meta?.changes) return json({ error: "Message not found." }, 404);
  return json({ ok: true, status: publish ? "published" : "answered" });
}

export function onRequestGet() {
  return json({ error: "Method not allowed." }, 405, { Allow: "POST" });
}
