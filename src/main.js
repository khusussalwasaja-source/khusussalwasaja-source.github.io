import { portfolio } from "./data/portfolio.js";

const byId = (id) => document.getElementById(id);
const isGitHubPagesPreview = import.meta.env.VITE_SITE_MODE === "github-pages";
const TURNSTILE_TEST_SITE_KEY = "1x00000000000000000000AA";

function renderPortfolio() {
  let activePortfolio = portfolio;
  if (new URLSearchParams(location.search).get("studioPreview") === "1") {
    try { const draft = JSON.parse(localStorage.getItem("portfolio-studio-live-preview") || "null"); if (draft) activePortfolio = { ...portfolio, ...draft }; } catch {}
  }
  const content = activePortfolio;
  document.title = content.name === "YOUR NAME"
    ? "[Your Name] — Immersive City Portfolio"
    : `${content.name} — Immersive Portfolio`;
  byId("brand-name").innerHTML = `${escapeHtml(content.name)}<span class="brand-dot">.</span>`;
  byId("footer-name").innerHTML = `${escapeHtml(content.name)}<span class="brand-dot">.</span>`;
  byId("hero-copy").textContent = content.heroCopy;
  const aboutHeading = byId("about-heading");
  const headingWords = String(content.aboutHeading).trim().split(/\s+/);
  const accentWords = headingWords.splice(Math.max(1, headingWords.length - 2));
  aboutHeading.replaceChildren(document.createTextNode(headingWords.join(" ")));
  aboutHeading.append(document.createElement("br"));
  const accent = document.createElement("span");
  accent.textContent = accentWords.join(" ");
  aboutHeading.append(accent);
  byId("about-copy").textContent = content.aboutCopy;
  const profilePhoto = byId("profile-photo");
  if (content.profilePhoto) {
    profilePhoto.src = content.profilePhoto;
    profilePhoto.hidden = false;
  } else {
    profilePhoto.hidden = true;
  }
  byId("year").textContent = new Date().getFullYear();

  const grid = byId("project-grid");
  grid.replaceChildren();
  content.projects.forEach((project) => {
    const article = document.createElement("article");
    article.className = "project-card";
    const top = document.createElement("div");
    top.className = "project-card-top";
    top.innerHTML = `<span>${escapeHtml(project.number)}</span><span class="project-tag">${escapeHtml(project.tag)}</span>`;
    if (project.image) {
      const image = document.createElement("img");
      image.className = "project-image";
      image.src = project.image;
      image.alt = project.imageAlt || project.title;
      image.loading = "lazy";
      image.decoding = "async";
      article.append(image);
    }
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
  if (isGitHubPagesPreview) {
    const empty = document.createElement("p");
    empty.className = "empty-state preview-note";
    empty.textContent = "Q&A preview: the public feed becomes live after the site is connected to Cloudflare Pages and D1.";
    container.replaceChildren(empty);
    return;
  }
  try {
    const response = await fetch("/api/answers", {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error("Unable to load answers");
    const data = await response.json();
    const answers = Array.isArray(data.answers) ? data.answers.slice(0, 25) : [];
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
      const publishedAt = entry.publishedAt ? new Date(entry.publishedAt.replace(" ", "T") + "Z") : null;
      date.textContent = publishedAt && !Number.isNaN(publishedAt.valueOf())
        ? publishedAt.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
        : "Published";
      content.append(question, answer, date);
      item.append(number, content);
      container.append(item);
    });
  } catch {
    const error = document.createElement("p");
    error.className = "empty-state";
    error.textContent = "The public answers are temporarily unavailable. Please try again later.";
    container.replaceChildren(error);
  }
}

let turnstileToken = "";
function setupQuestionForm() {
  const form = byId("question-form");
  const submit = byId("question-submit");
  const message = byId("form-message");
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || (isGitHubPagesPreview ? TURNSTILE_TEST_SITE_KEY : "");
  submit.disabled = true;

  if (isGitHubPagesPreview) {
    message.textContent = "GitHub Pages preview: the Turnstile test widget is active. Sending is disabled here; private submissions are enabled on Cloudflare.";
  } else if (!siteKey) {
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
      "refresh-expired": "auto",
      callback(token) {
        turnstileToken = token;
        if (isGitHubPagesPreview) {
          submit.disabled = true;
          message.textContent = "Turnstile test passed. GitHub Pages has no private API, so question sending stays disabled until Cloudflare deployment.";
        } else {
          submit.disabled = false;
          message.textContent = "Verification complete. Your question is ready to send.";
        }
      },
      "expired-callback"() {
        turnstileToken = "";
        submit.disabled = true;
        message.textContent = isGitHubPagesPreview
          ? "The Turnstile test token expired. Verify again to test the widget."
          : "Verification expired. Please verify again.";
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
    if (isGitHubPagesPreview) {
      message.textContent = "Preview only: private message submission is intentionally unavailable on GitHub Pages.";
      return;
    }
    const question = byId("question").value.trim();
    if (question.length < 10 || question.length > 2000 || !turnstileToken) {
      message.textContent = "Enter a question between 10 and 2,000 characters and complete Turnstile.";
      return;
    }
    submit.disabled = true;
    message.textContent = "Sending your question…";
    try {
      const response = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ question, turnstileToken }),
        signal: AbortSignal.timeout(12000)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Your question could not be sent.");
      form.reset();
      window.turnstile?.reset();
      turnstileToken = "";
      message.textContent = "Your question has been sent privately. Thank you!";
    } catch (error) {
      message.textContent = error.name === "TimeoutError"
        ? "The request timed out. Please try again."
        : (error.message || "Something went wrong. Please try again.");
      window.turnstile?.reset();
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
