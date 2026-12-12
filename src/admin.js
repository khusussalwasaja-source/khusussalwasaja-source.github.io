import "./styles.css";

const isGitHubPagesPreview=import.meta.env.VITE_SITE_MODE==="github-pages";
const inbox=document.getElementById("inbox-list");
const message=document.getElementById("admin-message");
const refreshButton=document.getElementById("refresh-inbox");

function element(tag,className,text){
  const node=document.createElement(tag);
  if(className)node.className=className;
  if(text!==undefined)node.textContent=text;
  return node;
}
function readPreviewInbox(){
  try{
    const items=JSON.parse(localStorage.getItem("portfolio-qna-preview-inbox") || "[]");
    return Array.isArray(items)?items:[];
  }catch{return[];}
}
function savePreviewInbox(items){
  localStorage.setItem("portfolio-qna-preview-inbox",JSON.stringify(items));
  const publicAnswers=items
    .filter(item=>item.status==="published" && item.answer)
    .sort((a,b)=>String(b.publishedAt || b.createdAt).localeCompare(String(a.publishedAt || a.createdAt)))
    .slice(0,25)
    .map(item=>({id:item.id,question:item.question,answer:item.answer,publishedAt:item.publishedAt || item.createdAt}));
  localStorage.setItem("portfolio-qna-preview-public",JSON.stringify(publicAnswers));
}
async function loadInbox(){
  refreshButton.disabled=true;
  inbox.replaceChildren();
  try{
    if(isGitHubPagesPreview){
      const items=readPreviewInbox();
      message.textContent="LOCAL DEMO ONLY · This inbox exists only in this browser. It is not private and is not sent to a server.";
      if(!items.length)inbox.append(element("p","empty-state","No local test questions yet. Send one from the portfolio contact form."));
      items.forEach(item=>inbox.append(renderMessage(item)));
      return;
    }
    message.textContent="Loading private messages…";
    const response=await fetch("/api/admin/inbox",{headers:{Accept:"application/json"}});
    if(response.status===401 || response.status===403)throw new Error("Access denied. Sign in through the configured Cloudflare Access policy.");
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error || "Could not load the inbox.");
    const items=Array.isArray(data.messages)?data.messages:[];
    message.textContent=items.length
      ? `${items.length} private message(s). Unpublished items older than seven days are automatically deleted.`
      : "Your inbox is clear.";
    if(!items.length)inbox.append(element("p","empty-state","Your private inbox is clear."));
    items.forEach(item=>inbox.append(renderMessage(item)));
  }catch(error){
    message.textContent=error.message || "Could not load the inbox.";
  }finally{
    refreshButton.disabled=false;
  }
}
function renderMessage(item){
  const card=element("article","inbox-card");
  const meta=element("div","inbox-meta");
  meta.append(
    element("span","inbox-id",`MESSAGE #${item.id}`),
    element("span",`inbox-status status-${item.status}`,String(item.status || "pending").toUpperCase()),
    element("span","inbox-date",item.createdAt || "")
  );
  const question=element("p","inbox-question",item.question);
  const answerLabel=element("label","admin-field-label","Your answer");
  const answer=document.createElement("textarea");
  answer.className="admin-answer";
  answer.rows=4;
  answer.maxLength=5000;
  answer.placeholder="Write a thoughtful answer…";
  answer.value=item.answer || "";
  const actions=element("div","inbox-actions");
  const publishLabel=element("label","publish-toggle");
  const publish=document.createElement("input");
  publish.type="checkbox";
  publish.checked=item.status==="published";
  publishLabel.append(publish,element("span","","Publish publicly"));
  const save=element("button","button button-primary","Save answer");
  save.type="button";
  const remove=element("button","button button-danger","Delete");
  remove.type="button";
  actions.append(publishLabel,save,remove);
  save.addEventListener("click",async()=>{
    save.disabled=true;
    try{
      if(isGitHubPagesPreview){
        if(publish.checked && answer.value.trim().length<2)throw new Error("Write an answer before publishing this test question.");
        const items=readPreviewInbox();
        const target=items.find(entry=>entry.id===item.id);
        if(!target)throw new Error("This test message no longer exists.");
        target.answer=answer.value.trim();
        target.status=publish.checked?"published":"answered";
        target.publishedAt=publish.checked?new Date().toISOString():"";
        savePreviewInbox(items);
        message.textContent=publish.checked
          ? "Test answer published to this browser's local Q&A feed."
          : "Test answer saved locally but not published.";
      }else{
        await adminPost("/api/admin/reply",{id:item.id,answer:answer.value,publish:publish.checked});
        message.textContent=publish.checked?"Answer saved and published.":"Private answer saved.";
      }
      await loadInbox();
    }catch(error){
      message.textContent=error.message || "The answer could not be saved.";
      save.disabled=false;
    }
  });
  remove.addEventListener("click",async()=>{
    if(!window.confirm("Permanently delete this message?"))return;
    remove.disabled=true;
    try{
      if(isGitHubPagesPreview){
        savePreviewInbox(readPreviewInbox().filter(entry=>entry.id!==item.id));
        message.textContent="Local test message deleted.";
      }else{
        await adminPost("/api/admin/delete",{id:item.id});
        message.textContent="Message deleted.";
      }
      await loadInbox();
    }catch(error){
      message.textContent=error.message || "The message could not be deleted.";
      remove.disabled=false;
    }
  });
  card.append(meta,question,answerLabel,answer,actions);
  return card;
}
async function adminPost(url,body){
  const response=await fetch(url,{
    method:"POST",
    headers:{"Content-Type":"application/json",Accept:"application/json"},
    body:JSON.stringify(body)
  });
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error || "The request failed.");
  return data;
}
refreshButton.addEventListener("click",loadInbox);
loadInbox();
