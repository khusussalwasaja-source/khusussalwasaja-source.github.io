import { isSameOrigin, json, readJson } from "../../_utils.js";

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return json({ error: "Invalid request origin." }, 403);
  if (!env.DB) return json({ error: "Database is not configured." }, 503);
  const body = await readJson(request);
  const id = Number(body?.id);
  if (!Number.isSafeInteger(id) || id < 1) return json({ error: "Invalid message ID." }, 400);
  const result = await env.DB.prepare("DELETE FROM messages WHERE id = ?").bind(id).run();
  if (!result.meta?.changes) return json({ error: "Message not found." }, 404);
  return json({ ok: true });
}

export function onRequestGet() {
  return json({ error: "Method not allowed." }, 405, { Allow: "POST" });
}
