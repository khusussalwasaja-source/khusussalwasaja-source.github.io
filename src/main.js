import "./styles.css";
import { portfolio } from "./data/portfolio.js";

const byId = (id) => document.getElementById(id);

function renderPortfolio() {
  document.title = portfolio.name === "YOUR NAME"
    ? "[Your Name] — Immersive City Portfolio"
    : `${portfolio.name} — Immersive Portfolio`;
  byId("brand-name").innerHTML = `${escapeHtml(portfolio.name)}<span class="brand-dot">.</span>`;
  byId("footer-name").innerHTML = `${escapeHtml(portfolio.name)}<span class="brand-dot">.</span>`;
  byId("hero-copy").textContent = portfolio.heroCopy;
  const aboutHeading = byId("about-heading");
  const headingWords = String(portfolio.aboutHeading).trim().split(/\\s+/);
  const accentWords = headingWords.splice(Math.max(1, headingWords.length - 2));
  aboutHeading.replaceChildren(document.createTextNode(headingWords.join(" ")));
  aboutHeading.append(document.createElement("br"));
  const accent = document.createElement("span");
  accent.textContent = accentWords.join(" ");
  aboutHeading.append(accent);
  byId("about-copy").textContent = portfolio.aboutCopy;
  byId("year").textContent = new Date().getFullYear();

  const grid = byId("project-grid");
  grid.replaceChildren();
  portfolio.projects.forEach((project) => {
    const article = document.createElement("article");
    article.className = "project-card";
    const top = document.createElement("div");
    top.className = "project-card-top";
    top.innerHTML = `<span>${escapeHtml(project.number)}</span><span class="project-tag">${escapeHtml(project.tag)}</span>`;
    const category = document.createElement("p");
    category.className = "section-overline";
    category.textContent = project.category;
    const title = document.createElement("h3");
    title.textContent = project.title;
    const description = document.createElement("p");
    description.textContent = project.description;
    const link = document.createElement("a");
    link.className = "text-link";
    link.href = project.href;
    link.textContent = "Explore project ↗";
    article.append(top, category, title, description, link);
    grid.append(article);
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

async function loadAnswers() {
  const container = byId("answer-list");
  try {
    const response = await fetch("/api/answers", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("Unable to load answers");
    const data = await response.json();
    const answers = Array.isArray(data.answers) ? data.answers : [];
    container.replaceChildren();
    if (!answers.length) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "No public answers yet. Be the first to send a question.";
      container.append(empty);
      return;
    }
    answers.forEach((entry, index) => {
      const item = document.createElement("article");
      item.className = "answer-item";
      const number = document.createElement("span");
      number.className = "answer-number";
      number.textContent = String(index + 1).padStart(2, "0");
      const content = document.createElement("div");
      const question = document.createElement("h3");
      question.textContent = entry.question;
      const answer = document.createElement("p");
      answer.textContent = entry.answer;
      const date = document.createElement("span");
      date.className = "answer-date";
      date.textContent = entry.publishedAt ? new Date(entry.publishedAt.replace(" ", "T") + "Z").toLocaleDateString() : "Published";
      content.append(question, answer, date);
      item.append(number, content);
      container.append(item);
    });
  } catch {
    container.innerHTML = '<p class="empty-state">The public answers are temporarily unavailable.</p>';
  }
}

let turnstileToken = "";
function setupQuestionForm() {
  const form = byId("question-form");
  const submit = byId("question-submit");
  const message = byId("form-message");
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;

  if (!siteKey) {
    message.textContent = "The site owner needs to configure the public Turnstile site key before questions can be submitted.";
    return;
  }

  const script = document.createElement("script");
  script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  script.async = true;
  script.defer = true;
  script.onload = () => {
    if (!window.turnstile) {
      message.textContent = "Anti-spam verification could not be loaded. Please try again later.";
      return;
    }
    window.turnstile.render("#turnstile-container", {
      sitekey: siteKey,
      theme: "dark",
      callback(token) {
        turnstileToken = token;
        submit.disabled = false;
        message.textContent = "Verification complete. Your question is ready to send.";
      },
      "expired-callback"() {
        turnstileToken = "";
        submit.disabled = true;
        message.textContent = "Verification expired. Please verify again.";
      },
      "error-callback"() {
        turnstileToken = "";
        submit.disabled = true;
        message.textContent = "Verification failed to load. Please refresh and try again.";
      }
    });
  };
  script.onerror = () => { message.textContent = "Anti-spam verification could not be loaded."; };
  document.head.append(script);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const question = byId("question").value.trim();
    if (question.length < 10 || question.length > 2000 || !turnstileToken) return;
    submit.disabled = true;
    message.textContent = "Sending your question…";
    try {
      const response = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ question, turnstileToken })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Your question could not be sent.");
      form.reset();
      if (window.turnstile) window.turnstile.reset();
      turnstileToken = "";
      message.textContent = "Your question has been sent privately. Thank you!";
    } catch (error) {
      message.textContent = error.message || "Something went wrong. Please try again.";
      if (window.turnstile) window.turnstile.reset();
      turnstileToken = "";
    } finally {
      submit.disabled = true;
    }
  });
}

function setupCity() {
  const status = byId("city-status");
  const tooltip = byId("city-tooltip");
  const canvas = byId("city-canvas");
  let city = null;
  let cancelled = false;
  let idleHandle = null;
  status.innerHTML = '<span class="status-dot"></span><span>PREPARING CITY ENGINE</span>';

  const startCity = async () => {
    try {
      // Defer the Three.js download/parse until the main page has rendered.
      const { createCity } = await import("./city/city.js");
      if (cancelled) return;
      city = createCity(canvas, {
        onReady() {
          status.innerHTML = '<span class="status-dot"></span><span>CITY ONLINE · DRAG TO EXPLORE</span>';
        },
        onFallback() {
          status.innerHTML = '<span class="status-dot status-dot-muted"></span><span>2D FALLBACK VIEW</span>';
        },
        onLandmark(landmark) {
          tooltip.hidden = false;
          tooltip.textContent = `${landmark.title} — ${landmark.description}`;
          window.setTimeout(() => { tooltip.hidden = true; }, 4200);
        }
      });
      document.querySelectorAll("[data-view]").forEach((button) => {
        button.addEventListener("click", () => {
          document.querySelectorAll("[data-view]").forEach((item) => item.classList.toggle("is-active", item === button));
          city?.setView(button.dataset.view);
        });
      });
      const activeMoveTimers = new Map();
      document.querySelectorAll("[data-move]").forEach((button) => {
        const direction = button.dataset.move;
        const stopMoving = () => {
          const timer = activeMoveTimers.get(button);
          if (timer) window.clearInterval(timer);
          activeMoveTimers.delete(button);
        };
        button.addEventListener("pointerdown", (event) => {
          event.preventDefault();
          stopMoving();
          city?.move(direction);
          const timer = window.setInterval(() => city?.move(direction), 110);
          activeMoveTimers.set(button, timer);
          button.setPointerCapture?.(event.pointerId);
        });
        ["pointerup", "pointercancel", "lostpointercapture", "pointerleave"].forEach((eventName) => {
          button.addEventListener(eventName, stopMoving);
        });
      });
      window.addEventListener("pagehide", () => {
        activeMoveTimers.forEach((timer) => window.clearInterval(timer));
        activeMoveTimers.clear();
      }, { once: true });
    } catch (error) {
      console.error("3D city initialization failed:", error);
      canvas.hidden = true;
      status.innerHTML = '<span class="status-dot status-dot-muted"></span><span>2D FALLBACK VIEW</span>';
    }
  };

  if ("requestIdleCallback" in window) {
    idleHandle = window.requestIdleCallback(startCity, { timeout: 1200 });
  } else {
    idleHandle = window.setTimeout(startCity, 250);
  }

  window.addEventListener("pagehide", () => {
    cancelled = true;
    if (city) city.dispose();
    if (idleHandle !== null) {
      window.cancelIdleCallback?.(idleHandle);
      window.clearTimeout(idleHandle);
    }
  }, { once: true });
}

renderPortfolio();
setupCity();
setupQuestionForm();
loadAnswers();
