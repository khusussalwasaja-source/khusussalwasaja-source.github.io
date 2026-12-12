import "./styles.css";
import "./studio.css";
import { zipSync, strToU8 } from "fflate";

const form = document.getElementById("studio-form");
const status = document.getElementById("studio-status");
const exportButton = document.getElementById("export-zip");
const fields = ["name","role","heroCopy","aboutHeading","aboutCopy","p1title","p1category","p1description","p1href","p2title","p2category","p2description","p2href","p3title","p3category","p3description","p3href"];
const images = new Map();
const $ = (id) => document.getElementById(id);
const value = (name) => form.elements.namedItem(name)?.value?.trim() || "";
function setStatus(message, error = false) { status.textContent = message; status.dataset.state = error ? "error" : "success"; }
function saveDraft() {
  const draft = Object.fromEntries(fields.map((key) => [key, value(key)]));
  try { localStorage.setItem("portfolio-studio-draft-v2", JSON.stringify(draft)); setStatus("Draft tersimpan otomatis di browser ini."); return true; }
  catch { setStatus("Penyimpanan browser penuh/dibatasi. Export ZIP masih bisa digunakan.", true); return false; }
}
function loadDraft() {
  try { const draft = JSON.parse(localStorage.getItem("portfolio-studio-draft-v2") || "{}"); for (const key of fields) { const field = form.elements.namedItem(key); if (field && typeof draft[key] === "string") field.value = draft[key]; } }
  catch { setStatus("Draft lama tidak dapat dibaca. Lo bisa mulai draft baru.", true); }
}
async function compressImage(file) {
  if (!file || !file.type.startsWith("image/")) throw new Error("Pilih gambar JPG, PNG, atau WebP.");
  if (file.size > 15 * 1024 * 1024) throw new Error("Ukuran foto asli maksimal 15 MB.");
  let source;
  if ("createImageBitmap" in window) source = await createImageBitmap(file);
  else { const img = new Image(); img.src = URL.createObjectURL(file); await img.decode(); source = img; }
  const scale = Math.min(1, 1800 / Math.max(source.width, source.height));
  const canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(source.width * scale)); canvas.height = Math.max(1, Math.round(source.height * scale));
  const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Browser tidak bisa memproses gambar.");
  ctx.fillStyle = "#f4efe6"; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.drawImage(source,0,0,canvas.width,canvas.height); source.close?.();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve,"image/webp",0.84)); if (!blob) throw new Error("Gagal mengompres gambar.");
  return new Uint8Array(await blob.arrayBuffer());
}
const imageInputs = [["profile-image","profile","profile-preview"],["p1-image","p1","p1-preview"],["p2-image","p2","p2-preview"],["p3-image","p3","p3-preview"]];
for (const [inputId,key,previewId] of imageInputs) {
  $(inputId).addEventListener("change", async () => {
    const file = $(inputId).files?.[0]; if (!file) return; $(inputId).disabled = true; setStatus("Mengoptimalkan " + file.name + "…");
    try { const bytes = await compressImage(file); images.set(key,bytes); const preview = $(previewId); const url = URL.createObjectURL(new Blob([bytes],{type:"image/webp"})); if (preview.dataset.objectUrl) URL.revokeObjectURL(preview.dataset.objectUrl); preview.dataset.objectUrl=url; preview.src=url; preview.hidden=false; setStatus(file.name + " berhasil ditambahkan."); }
    catch (error) { $(inputId).value=""; setStatus(error.message || "Foto gagal diproses.",true); }
    finally { $(inputId).disabled=false; }
  });
}
form.addEventListener("input", () => { clearTimeout(form._saveTimer); form._saveTimer=setTimeout(saveDraft,250); });
form.addEventListener("change", saveDraft);
$("preview-site").addEventListener("click", () => {
  saveDraft();
  const draft = { name:value("name") || "YOUR NAME", role:value("role") || "Independent creator", heroCopy:value("heroCopy"), aboutHeading:value("aboutHeading"), aboutCopy:value("aboutCopy"), projects:[1,2,3].map((i) => ({number:String(i).padStart(2,"0"),title:value("p"+i+"title"),category:value("p"+i+"category"),description:value("p"+i+"description"),href:value("p"+i+"href") || "#contact",tag:"PREVIEW"})).filter((p) => p.title) };
  try { localStorage.setItem("portfolio-studio-live-preview",JSON.stringify(draft)); const tab=window.open("/?studioPreview=1","_blank"); if (!tab) setStatus("Pop-up diblokir. Izinkan pop-up browser lalu tekan Preview lagi.",true); else setStatus("Preview draft terbaru sudah dibuka. Foto akan tampil setelah export dan commit."); }
  catch { setStatus("Browser tidak mengizinkan penyimpanan preview.",true); }
});
exportButton.addEventListener("click", async () => {
  exportButton.disabled=true; setStatus("Menyiapkan file portfolio dan foto…");
  try {
    saveDraft(); const projects=[];
    for (let i=1;i<=3;i++) { const title=value("p"+i+"title"); if (!title) continue; projects.push({number:String(i).padStart(2,"0"),title,category:value("p"+i+"category") || "PROJECT",description:value("p"+i+"description"),href:value("p"+i+"href") || "#contact",tag:"SELECTED WORK",...(images.has("p"+i) ? {image:"/uploads/project-"+String(i).padStart(2,"0")+".webp",imageAlt:title+" project cover"} : {})}); }
    const data={name:value("name") || "YOUR NAME",role:value("role") || "Independent creator",heroCopy:value("heroCopy") || "A living digital space for work, experiments, and everything in between.",aboutHeading:value("aboutHeading") || "Curiosity is the starting point.",aboutCopy:value("aboutCopy") || "Add your introduction in Portfolio Studio.",...(images.has("profile") ? {profilePhoto:"/uploads/profile.webp"} : {}),projects};
    const archive={"src/data/portfolio.js":strToU8("// Generated by Portfolio Studio.\nexport const portfolio = "+JSON.stringify(data,null,2)+";\n"),"PORTFOLIO-IMPORT.txt":strToU8("Extract this ZIP in the repository root, replace src/data/portfolio.js, and commit to main. Images are under public/uploads/.\n")};
    if (images.has("profile")) archive["public/uploads/profile.webp"]=images.get("profile");
    for (let i=1;i<=3;i++) if (images.has("p"+i)) archive["public/uploads/project-"+String(i).padStart(2,"0")+".webp"]=images.get("p"+i);
    const blob=new Blob([zipSync(archive,{level:6})],{type:"application/zip"}); const url=URL.createObjectURL(blob);
    document.querySelector(".studio-download-link")?.remove(); const link=document.createElement("a"); link.href=url; link.download="portfolio-update.zip"; link.textContent="Download portfolio-update.zip"; link.className="studio-download-link";
    link.style.cssText="display:inline-flex;margin-top:14px;padding:12px 16px;border-radius:999px;background:#4b5d49;color:white;font-weight:700;text-decoration:none;position:relative;z-index:5"; status.after(link); link.click();
    setStatus("ZIP berhasil dibuat. Jika unduhan tidak otomatis, tekan link Download portfolio-update.zip di bawah ini."); window.setTimeout(() => URL.revokeObjectURL(url),120000);
  } catch (error) { setStatus("Export gagal: "+(error.message || "coba foto lebih kecil."),true); }
  finally { exportButton.disabled=false; }
});
loadDraft(); setStatus("Studio siap. Draft tersimpan otomatis saat lo mengetik.");