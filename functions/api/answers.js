import { json } from "../_utils.js";

export async function onRequestGet({ env }) {
  if (!env.DB) return json({ answers: [] }, 200);
  const result = await env.DB.prepare(
    "SELECT id, question, answer, published_at FROM messages WHERE status = 'published' AND answer IS NOT NULL ORDER BY published_at DESC, id DESC LIMIT 25"
  ).all();

  return json({
    answers: (result.results || []).map((row) => ({
      id: row.id,
      question: row.question,
      answer: row.answer,
      publishedAt: row.published_at
    }))
  }, 200, { "Cache-Control": "public, max-age=60, s-maxage=120" });
}
