import { portfolio } from "./data/portfolio.js";

const byId = (id) => document.getElementById(id);
const isGitHubPagesPreview = import.meta.env.VITE_SITE_MODE === "github-pages";
const TURNSTILE_TEST_SITE_KEY = "1x00000000000000000000AA";

async function renderPortfolio() {
  let activePortfolio = portfolio;
  let previewDraft = null;
  if (new URLSearchParams(location.search).get("studioPreview") === "1") {
    try {
      previewDraft = JSON.parse(localStorage.getItem("portfolio-studio-live-preview") || "null");
      if (previewDraft) activePortfolio = { ...portfolio, ...previewDraft };
    } catch {}
  }

  if (previewDraft?.studioAssets) {
    try {
      const { getStudioImage } = await import("./studio-storage.js");
      if (previewDraft.studioAssets.profile) {
        const blob = await getStudioImage("profile");
        if (blob) activePortfolio.profilePhoto = URL.createObjectURL(blob);
      } else activePortfolio.profilePhoto = "";
      for (const project of activePortfolio.projects || []) {
        if (!project.studioAssetKey) continue;
        const blob = await getStudioImage(project.studioAssetKey);
        if (blob) project.image = URL.createObjectURL(blob);
      }
    } catch (error) {
      console.warn("Could not load local Studio images into preview.", error);
    }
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
  } else profilePhoto.hidden = true;
  byId("year").textContent = new Date().getFullYear();

  const grid = byId("project-grid");
  grid.replaceChildren();
  (Array.isArray(content.projects) ? content.projects : []).forEach((project) => {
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

  const previewInboxLink = byId("preview-qna-link");
  if (previewInboxLink) previewInboxLink.hidden = !isGitHubPagesPreview;
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

async function loadAnswers() {
  const container = byId("answer-list");
  let answers = [];
  if (isGitHubPagesPreview) {
    try { answers = JSON.parse(localStorage.getItem("portfolio-qna-preview-public") || "[]"); }
    catch { answers = []; }
  } else {
    try {
      const response = await fetch("/api/answers", {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) throw new Error("Unable to load answers");
      const data = await response.json();
      answers = Array.isArray(data.answers) ? data.answers : [];
    } catch {
      const error = document.createElement("p");
      error.className = "empty-state";
      error.textContent = "The public answers are temporarily unavailable. Please try again later.";
      container.replaceChildren(error);
      return;
    }
  }
  container.replaceChildren();
  answers = answers.slice(0, 25);
  if (!answers.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = isGitHubPagesPreview
      ? "Local Q&A test feed is empty. Submit a test question, then answer and publish it from the Test Q&A inbox."
      : "No public answers yet. Be the first to send a question.";
    container.append(empty);
    return;
  }
  answers.forEach((entry,index)=>{
    const item=document.createElement("article");
    item.className="answer-item";
    const number=document.createElement("span");
    number.className="answer-number";
    number.textContent=String(index+1).padStart(2,"0");
    const content=document.createElement("div");
    const question=document.createElement("h3");
    question.textContent=entry.question;
    const answer=document.createElement("p");
    answer.textContent=entry.answer;
    const date=document.createElement("span");
    date.className="answer-date";
    const publishedAt=entry.publishedAt ? new Date(String(entry.publishedAt).replace(" ","T").replace(/Z$/,"")+"Z") : null;
    date.textContent=publishedAt && !Number.isNaN(publishedAt.valueOf())
      ? publishedAt.toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"})
      : "Published";
    content.append(question,answer,date);
    item.append(number,content);
    container.append(item);
  });
}
let turnstileToken = window.__portfolioTurnstileToken || "";
function setupQuestionForm() {
  const form=byId("question-form");
  const questionInput=byId("question");
  const submit=byId("question-submit");
  const message=byId("form-message");
  const updateButton=()=>{
    // Cloudflare may complete before this module attaches its event listener.
    turnstileToken = turnstileToken || window.__portfolioTurnstileToken || "";
    const length=questionInput.value.trim().length;
    submit.disabled=!(length>=10 && length<=2000 && Boolean(turnstileToken));
  };
  const clearToken=()=>{
    turnstileToken="";
    window.__portfolioTurnstileToken="";
    updateButton();
    window.turnstile?.reset();
  };

  message.textContent=isGitHubPagesPreview
    ? "Turnstile TEST MODE. Questions are stored only in this browser so you can test the Q&A flow."
    : "Complete Cloudflare verification to send a private question.";

  document.addEventListener("portfolio:turnstile-success",(event)=>{
    turnstileToken=String(event.detail || window.__portfolioTurnstileToken || "");
    window.__portfolioTurnstileToken=turnstileToken;
    message.textContent=isGitHubPagesPreview
      ? "Test CAPTCHA passed. Send a test question to check the local inbox."
      : "Verification complete. Your question is ready to send.";
    updateButton();
  });
  document.addEventListener("portfolio:turnstile-expired",()=>{
    clearToken();
    message.textContent="Verification expired. Please verify again.";
  });
  document.addEventListener("portfolio:turnstile-error",()=>{
    clearToken();
    message.textContent="Turnstile could not load. Refresh the page and try again.";
  });
  questionInput.addEventListener("input",updateButton);
  updateButton();

  form.addEventListener("submit",async(event)=>{
    event.preventDefault();
    turnstileToken = turnstileToken || window.__portfolioTurnstileToken || "";
    const question=questionInput.value.trim();
    if(question.length<10 || question.length>2000 || !turnstileToken){
      message.textContent="Enter 10–2,000 characters and complete CAPTCHA first.";
      updateButton();
      return;
    }
    submit.disabled=true;
    if(isGitHubPagesPreview){
      try{
        const inbox=JSON.parse(localStorage.getItem("portfolio-qna-preview-inbox") || "[]");
        inbox.unshift({
          id:"TEST-"+Date.now().toString(36).toUpperCase(),
          question,
          answer:"",
          status:"pending",
          createdAt:new Date().toISOString()
        });
        localStorage.setItem("portfolio-qna-preview-inbox",JSON.stringify(inbox.slice(0,100)));
        form.reset();
        clearToken();
        message.textContent="Test question saved locally. Open “Test Q&A inbox” in the footer to answer and publish it. Nothing was sent to a server.";
      }catch{
        message.textContent="The browser could not save this local test question.";
        clearToken();
      }
      return;
    }

    message.textContent="Sending your question privately…";
    try{
      const response=await fetch("/api/questions",{
        method:"POST",
        headers:{"Content-Type":"application/json",Accept:"application/json"},
        body:JSON.stringify({question,turnstileToken}),
        signal:AbortSignal.timeout(12000)
      });
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error || "Your question could not be sent.");
      form.reset();
      clearToken();
      message.textContent="Your question has been sent privately. Thank you!";
    }catch(error){
      message.textContent=error.name==="TimeoutError"
        ? "The request timed out. Please try again."
        : (error.message || "Something went wrong. Please try again.");
      clearToken();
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

renderPortfolio().catch((error)=>console.error('Portfolio rendering failed:',error));
setupCity();
setupQuestionForm();
loadAnswers();
