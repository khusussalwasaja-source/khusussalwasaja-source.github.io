const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders }
  });
}

export function validateQuestion(value) {
  if (typeof value !== "string") return null;
  const question = value.trim();
  return question.length >= 10 && question.length <= 2000 ? question : null;
}

export function validateAnswer(value) {
  if (typeof value !== "string") return null;
  const answer = value.trim();
  return answer.length >= 2 && answer.length <= 5000 ? answer : null;
}

export async function hashSender(ip, salt) {
  const input = new TextEncoder().encode(`${salt}:${ip || "unknown"}`);
  const digest = await crypto.subtle.digest("SHA-256", input);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function verifyTurnstile(token, secret, remoteIp) {
  if (!token || !secret) return { success: false };
  const params = new URLSearchParams({ secret, response: token });
  if (remoteIp) params.set("remoteip", remoteIp);
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: params,
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) return { success: false };
    const result = await response.json();
    return { success: result.success === true, hostname: result.hostname || null };
  } catch {
    return { success: false };
  }
}

export function isSameOrigin(request) {
  const origin = request.headers.get("Origin");
  return Boolean(origin && origin === new URL(request.url).origin);
}

export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
