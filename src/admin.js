import "./styles.css";

const isGitHubPagesPreview = import.meta.env.VITE_SITE_MODE === "github-pages";

const inbox = document.getElementById("inbox-list");
const message = document.getElementById("admin-message");
const refreshButton = document.getElementById("refresh-inbox");

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

async function loadInbox() {
  refreshButton.disabled = true;
  message.textContent = "Loading private messages…";
  inbox.replaceChildren();
  try {
    const response = await fetch("/api/admin/inbox", { headers: { Accept: "application/json" } });
    if (response.status === 401 || response.status === 403) {
      throw new Error("Access denied. Sign in through the configured Cloudflare Access policy.");
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not load the inbox.");
    const items = Array.isArray(data.messages) ? data.messages : [];
    message.textContent = items.length
      ? `${items.length} private message(s). Unpublished items older than seven days are automatically deleted.`
      : "Your inbox is clear.";
    items.forEach((item) => inbox.append(renderMessage(item)));
  } catch (error) {
    message.textContent = error.message || "Could not load the inbox.";
  } finally {
    refreshButton.disabled = false;
  }
}

function renderMessage(item) {
  const card = element("article", "inbox-card");
  const meta = element("div", "inbox-meta");
  meta.append(
    element("span", "inbox-id", `MESSAGE #${item.id}`),
    element("span", `inbox-status status-${item.status}`, item.status.toUpperCase()),
    element("span", "inbox-date", item.createdAt || "")
  );
  const question = element("p", "inbox-question", item.question);
  const answerLabel = element("label", "admin-field-label", "Your answer");
  const answer = document.createElement("textarea");
  answer.className = "admin-answer";
  answer.rows = 4;
  answer.maxLength = 5000;
  answer.placeholder = "Write a thoughtful answer…";
  answer.value = item.answer || "";
  const actions = element("div", "inbox-actions");
  const publishLabel = element("label", "publish-toggle");
  const publish = document.createElement("input");
  publish.type = "checkbox";
  publish.checked = item.status === "published";
  publishLabel.append(publish, element("span", "", "Publish publicly"));
  const save = element("button", "button button-primary", "Save answer");
  save.type = "button";
  const remove = element("button", "button button-danger", "Delete");
  remove.type = "button";
  actions.append(publishLabel, save, remove);
  save.addEventListener("click", async () => {
    save.disabled = true;
    try {
      await adminPost("/api/admin/reply", { id: item.id, answer: answer.value, publish: publish.checked });
      message.textContent = publish.checked ? "Answer saved and published." : "Private answer saved.";
      await loadInbox();
    } catch (error) {
      message.textContent = error.message;
      save.disabled = false;
    }
  });
  remove.addEventListener("click", async () => {
    if (!window.confirm("Permanently delete this message?")) return;
    remove.disabled = true;
    try {
      await adminPost("/api/admin/delete", { id: item.id });
      message.textContent = "Message deleted.";
      await loadInbox();
    } catch (error) {
      message.textContent = error.message;
      remove.disabled = false;
    }
  });
  card.append(meta, question, answerLabel, answer, actions);
  return card;
}

async function adminPost(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "The request failed.");
  return data;
}

if (isGitHubPagesPreview) {
  refreshButton.disabled = true;
  message.textContent = "Preview mode only. This dashboard is intentionally inactive on GitHub Pages because private inbox access requires Cloudflare Access and the server-side API.";
} else {
  refreshButton.addEventListener("click", loadInbox);
  loadInbox();
}
