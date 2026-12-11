import { json } from "../../_utils.js";

export async function onRequestGet({ env }) {
  if (!env.DB) return json({ error: "Database is not configured." }, 503);
  const result = await env.DB.prepare(
    "SELECT id, question, answer, status, created_at FROM messages ORDER BY created_at DESC, id DESC LIMIT 150"
  ).all();

  return json({
    messages: (result.results || []).map((row) => ({
      id: row.id,
      question: row.question,
      answer: row.answer,
      status: row.status,
      createdAt: row.created_at
    }))
  });
}
