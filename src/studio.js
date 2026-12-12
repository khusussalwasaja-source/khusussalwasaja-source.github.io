import { zipSync, strToU8 } from "fflate";
import { getStudioImage, saveStudioImage } from "./studio-storage.js";

const form = document.getElementById("studio-form");
const status = document.getElementById("studio-status");
const saveButton = document.getElementById("save-draft");
const exportButton = document.getElementById("export-zip");
const fields = [
  "name","role","heroCopy","aboutHeading","aboutCopy",
  "p1title","p1category","p1description","p1href",
  "p2title","p2category","p2description","p2href",
  "p3title","p3category","p3description","p3href"
];
const imageInputs = [
  ["profile-image","profile","profile-preview"],
  ["p1-image","p1","p1-preview"],
  ["p2-image","p2","p2-preview"],
  ["p3-image","p3","p3-preview"]
];
const images = new Map();
const objectUrls = new Set();
const $ = (id) => document.getElementById(id);
const value = (name) => form.elements.namedItem(name)?.value?.trim() || "";

function setStatus(message, error = false) {
  status.textContent = message;
  status.dataset.state = error ? "error" : "success";
}

function saveDraft() {
  const draft = {
    fields: Object.fromEntries(fields.map((key) => [key, value(key)])),
    savedAt: new Date().toISOString()
  };
  try {
    localStorage.setItem("portfolio-studio-draft-v3", JSON.stringify(draft));
    return true;
  } catch {
    setStatus("Browser storage is full or unavailable. Export your ZIP before leaving this page.", true);
    return false;
  }
}

function loadDraft() {
  try {
    const raw = localStorage.getItem("portfolio-studio-draft-v3")
      || localStorage.getItem("portfolio-studio-draft-v2");
    const saved = JSON.parse(raw || "{}");
    const draft = saved.fields || saved;
    for (const key of fields) {
      const field = form.elements.namedItem(key);
      if (field && typeof draft[key] === "string") field.value = draft[key];
    }
  } catch {
    setStatus("The previous text draft could not be read. You can start a new draft.", true);
  }
}

async function compressImage(file) {
  if (!file || !["image/jpeg","image/png","image/webp"].includes(file.type)) {
    throw new Error("Choose a JPG, PNG or WebP image.");
  }
  if (file.size > 15 * 1024 * 1024) throw new Error("The original image must be 15 MB or smaller.");
  let source;
  let temporaryUrl = "";
  if ("createImageBitmap" in window) {
    source = await createImageBitmap(file);
  } else {
    const image = new Image();
    temporaryUrl = URL.createObjectURL(file);
    image.src = temporaryUrl;
    await image.decode();
    source = image;
  }
  const scale = Math.min(1, 1800 / Math.max(source.width, source.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot process the selected image.");
  context.fillStyle = "#f4efe6";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  source.close?.();
  if (temporaryUrl) URL.revokeObjectURL(temporaryUrl);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.84));
  if (!blob) throw new Error("Image compression failed.");
  return new Uint8Array(await blob.arrayBuffer());
}

function showPreview(previewId, blob) {
  const preview = $(previewId);
  if (preview.dataset.objectUrl) {
    URL.revokeObjectURL(preview.dataset.objectUrl);
    objectUrls.delete(preview.dataset.objectUrl);
  }
  const url = URL.createObjectURL(blob);
  preview.dataset.objectUrl = url;
  objectUrls.add(url);
  preview.src = url;
  preview.hidden = false;
}

async function restoreImages() {
  for (const [inputId, key, previewId] of imageInputs) {
    try {
      const blob = await getStudioImage(key);
      if (!blob) continue;
      images.set(key, new Uint8Array(await blob.arrayBuffer()));
      showPreview(previewId, blob);
      const help = $(inputId).closest(".upload-field")?.querySelector(".upload-help");
      if (help) help.textContent = "Saved image restored from this device.";
    } catch {
      setStatus("A saved image could not be restored. You can select it again.", true);
    }
  }
}

for (const [inputId, key, previewId] of imageInputs) {
  $(inputId).addEventListener("change", async () => {
    const file = $(inputId).files?.[0];
    if (!file) return;
    $(inputId).disabled = true;
    saveButton.disabled = true;
    setStatus("Optimizing and saving " + file.name + "…");
    try {
      const bytes = await compressImage(file);
      await saveStudioImage(key, bytes);
      images.set(key, bytes);
      showPreview(previewId, new Blob([bytes], { type: "image/webp" }));
      const help = $(inputId).closest(".upload-field")?.querySelector(".upload-help");
      if (help) help.textContent = file.name + " saved on this device.";
      saveDraft();
      setStatus(file.name + " is saved on this device.");
    } catch (error) {
      $(inputId).value = "";
      setStatus(error.message || "The image could not be saved.", true);
    } finally {
      $(inputId).disabled = false;
      saveButton.disabled = false;
    }
  });
}

form.addEventListener("input", () => {
  clearTimeout(form._saveTimer);
  form._saveTimer = setTimeout(() => {
    if (saveDraft()) setStatus("Text draft auto-saved on this device.");
  }, 350);
});
form.addEventListener("change", () => {
  if (saveDraft()) setStatus("Draft saved on this device.");
});

saveButton.addEventListener("click", async () => {
  saveButton.disabled = true;
  try {
    if (!saveDraft()) throw new Error("Text draft could not be saved.");
    for (const [key, bytes] of images) await saveStudioImage(key, bytes);
    setStatus("Saved. Your text and uploaded images are stored on this device.");
  } catch (error) {
    setStatus(error.message || "Save failed. Export a ZIP before leaving.", true);
  } finally {
    saveButton.disabled = false;
  }
});

$("preview-site").addEventListener("click", () => {
  if (!saveDraft()) return;
  const draft = {
    name: value("name") || "YOUR NAME",
    role: value("role") || "Independent creator",
    heroCopy: value("heroCopy") || "A living digital space for work, experiments, and everything in between.",
    aboutHeading: value("aboutHeading") || "Curiosity is the starting point.",
    aboutCopy: value("aboutCopy") || "Add your introduction in Portfolio Studio.",
    projects: [1,2,3].map((i) => ({
      number: String(i).padStart(2, "0"),
      title: value("p" + i + "title"),
      category: value("p" + i + "category") || "PROJECT",
      description: value("p" + i + "description"),
      href: value("p" + i + "href") || "#contact",
      tag: "PREVIEW",
      studioAssetKey: "p" + i
    })).filter((project) => project.title),
    studioAssets: { profile: images.has("profile"), p1: images.has("p1"), p2: images.has("p2"), p3: images.has("p3") }
  };
  const tab = window.open("about:blank", "_blank");
  if (!tab) {
    setStatus("The browser blocked the preview tab. Allow pop-ups and press Preview again.", true);
    return;
  }
  try {
    localStorage.setItem("portfolio-studio-live-preview", JSON.stringify(draft));
    tab.location.href = "/?studioPreview=1";
    setStatus("Your latest draft and saved photos are ready in the preview tab.");
  } catch {
    tab.close();
    setStatus("The preview draft could not be stored by this browser.", true);
  }
});

exportButton.addEventListener("click", async () => {
  exportButton.disabled = true;
  setStatus("Preparing your portfolio files and images…");
  try {
    if (!saveDraft()) throw new Error("Text draft could not be saved.");
    const projects = [];
    for (let i = 1; i <= 3; i++) {
      const title = value("p" + i + "title");
      if (!title) continue;
      projects.push({
        number: String(i).padStart(2, "0"),
        title,
        category: value("p" + i + "category") || "PROJECT",
        description: value("p" + i + "description"),
        href: value("p" + i + "href") || "#contact",
        tag: "SELECTED WORK",
        ...(images.has("p" + i) ? {
          image: "/uploads/project-" + String(i).padStart(2, "0") + ".webp",
          imageAlt: title + " project cover"
        } : {})
      });
    }
    const data = {
      name: value("name") || "YOUR NAME",
      role: value("role") || "Independent creator",
      heroCopy: value("heroCopy") || "A living digital space for work, experiments, and everything in between.",
      aboutHeading: value("aboutHeading") || "Curiosity is the starting point.",
      aboutCopy: value("aboutCopy") || "Add your introduction in Portfolio Studio.",
      ...(images.has("profile") ? { profilePhoto: "/uploads/profile.webp" } : {}),
      projects
    };
    const archive = {
      "src/data/portfolio.js": strToU8("// Generated by Portfolio Studio.\nexport const portfolio = " + JSON.stringify(data, null, 2) + ";\n"),
      "PORTFOLIO-IMPORT.txt": strToU8(
        "1. Extract this ZIP in the repository root.\n" +
        "2. Replace src/data/portfolio.js with the included file.\n" +
        "3. Keep the public/uploads/ folder structure.\n" +
        "4. Commit the extracted files to main to publish.\n"
      )
    };
    if (images.has("profile")) archive["public/uploads/profile.webp"] = images.get("profile");
    for (let i = 1; i <= 3; i++) {
      if (images.has("p" + i)) archive["public/uploads/project-" + String(i).padStart(2, "0") + ".webp"] = images.get("p" + i);
    }
    const zipped = zipSync(archive, { level: 6 });
    if (!(zipped instanceof Uint8Array) || zipped.byteLength < 100) throw new Error("The ZIP archive could not be generated.");
    const blob = new Blob([zipped], { type: "application/zip" });
    const url = URL.createObjectURL(blob);
    document.querySelector(".studio-download-link")?.remove();
    const link = document.createElement("a");
    link.href = url;
    link.download = "portfolio-update.zip";
    link.textContent = "Tap here to download portfolio-update.zip";
    link.className = "studio-download-link";
    link.setAttribute("aria-label", "Download your portfolio ZIP file");
    status.after(link);
    setStatus("ZIP is ready. If your phone does not start the download automatically, tap the download link below.");
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000);
  } catch (error) {
    console.error("Portfolio ZIP export failed:", error);
    setStatus("Export failed: " + (error?.message || "Please try again with smaller images."), true);
  } finally {
    exportButton.disabled = false;
  }
});

loadDraft();
restoreImages();
setStatus("Studio ready. Changes auto-save; use Save draft for a manual save.");
window.addEventListener("pagehide", () => {
  for (const url of objectUrls) URL.revokeObjectURL(url);
});
