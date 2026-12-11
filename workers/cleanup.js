// Deploy this as a separate Cloudflare Worker with a Cron Trigger.
// It only removes private/unpublished inbox items; published Q&A remains available
// for the public latest-25 feed and is never deleted by this cleanup task.
export default {
  async scheduled(_controller, env, ctx) {
    if (!env.DB) throw new Error("D1 binding DB is required for inbox cleanup.");
    ctx.waitUntil(
      env.DB.prepare(
        "DELETE FROM messages WHERE status != 'published' AND created_at <= datetime('now', '-7 days')"
      ).run()
    );
  }
};
