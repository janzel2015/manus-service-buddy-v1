
const MAX_JSON_BYTES = Math.floor(4.4 * 1024 * 1024);
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_PROMPT_LENGTH = 2400;
const META_RESPONSES_ENDPOINT = "https://api.meta.ai/v1/responses";
const PROVIDER_TIMEOUT = 90000;

/** Meta Muse key: MODEL_API_KEY preferred; MODAL_API_KEY accepted as alias */
function getMetaApiKey() {
  const k = (process.env.MODEL_API_KEY || process.env.MODAL_API_KEY || "").trim().replace(/^["']|["']$/g, "");
  return k || "";
}



async function callMetaResponses({apiKey, model, instructions, input, maxTokens, temperature}){
  const res = await fetch(META_RESPONSES_ENDPOINT,{method:"POST",headers:{Authorization:`Bearer ${apiKey}`,"Content-Type":"application/json"},body:JSON.stringify({model, instructions, input, max_output_tokens:maxTokens, temperature}),signal:AbortSignal.timeout(PROVIDER_TIMEOUT)});
  if(!res.ok) throw new ApiError(res.status>=500?502:400, await readProviderError(res));
  const data = await res.json();
  // Responses API: output[] -> content[] -> text, or output_text
  let text = "";
  if(typeof data?.output_text === "string") text = data.output_text;
  else if(Array.isArray(data?.output)){
    for(const item of data.output){
      const parts = item?.content || item?.output || [];
      if(Array.isArray(parts)) for(const p of parts){ if(typeof p?.text==="string") text += p.text; }
      else if(typeof item?.text==="string") text += item.text;
    }
  }
  return { data, text: text.trim() };
}
async function callMetaResponsesImage({apiKey, prompt}){
  const res = await fetch(META_RESPONSES_ENDPOINT,{method:"POST",headers:{Authorization:`Bearer ${apiKey}`,"Content-Type":"application/json"},body:JSON.stringify({model:"muse-image-1.0", input: prompt}),signal:AbortSignal.timeout(PROVIDER_TIMEOUT)});
  if(!res.ok) throw new ApiError(res.status>=500?502:400, await readProviderError(res));
  const data = await res.json();
  const s = JSON.stringify(data);
  const b64 = data?.data?.[0]?.b64_json || data?.output?.[0]?.content?.[0]?.image?.b64_json || null;
  return { data, b64, raw: s };
}

class ApiError extends Error { constructor(s,m){ super(m); this.status=s; } }
function sendJson(res,status,payload){ res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}); res.end(JSON.stringify(payload)); }
function isAllowedOrigin(req){ const origin=req.headers.origin; if(!origin) return req.headers["sec-fetch-site"]!=="cross-site"; try{ const oh=new URL(origin).host.toLowerCase(); const fh=String(req.headers["x-forwarded-host"]||"").split(",")[0].trim(); const rh=(fh||req.headers.host||"").toLowerCase(); return Boolean(rh)&&oh===rh; }catch{ return false; } }
async function readJson(req){ if(req.body&&typeof req.body==="object") return req.body; const chunks=[]; for await(const c of req) chunks.push(c); return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
function requiredText(v,l,m=MAX_PROMPT_LENGTH){ if(typeof v!=="string") throw new ApiError(400,`${l} required`); const t=v.trim(); if(!t||t.length>m) throw new ApiError(400,`${l} 1-${m}`); return t; }
function toImageBuffer(dataUrl){ const match=dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/); if(!match) throw new ApiError(400,"Poster must be PNG/JPEG/WebP"); const img=Buffer.from(match[2],"base64"); if(!img.length||img.length>MAX_IMAGE_BYTES) throw new ApiError(413,"Poster <=3MB"); return { image:img, mimeType:match[1], dataUrl }; }
async function readProviderError(r){ let d=""; try{d=(await r.clone().text()).slice(0,500);}catch{} return `Meta ${r.status}: ${d}`; }
async function generateMetaPoster({service,prompt}){ const apiKey=getMetaApiKey(); if(!apiKey) throw new ApiError(503,"Poster not configured (set MODEL_API_KEY or MODAL_API_KEY in Vercel > Settings > Environment Variables, then Redeploy)"); const { b64 } = await callMetaResponsesImage({apiKey, prompt:`Create a polished vertical social media advertising poster background for ${service}. ${prompt}. Show an inviting, realistic scene that communicates quality and trust. Leave clean negative space for text overlays. Do not include text, letters, logos, prices, or watermarks.`}); if(typeof b64==="string" && b64.length>100) return {imageDataUrl:`data:image/png;base64,${b64}`}; throw new ApiError(502,"Meta no image"); }


async function generateMetaSuggestions({service, business, count = 4, maxLen = 160}){ const apiKey = getMetaApiKey(); if(!apiKey) throw new ApiError(503, "Suggest not configured (set MODEL_API_KEY or MODAL_API_KEY in Vercel > Settings > Environment Variables, then Redeploy)"); const biz = (business && String(business).trim()) || "Kap Carpentry"; const n = Math.min(Math.max(Number(count) || 4, 2), 6); const ml = Math.min(Math.max(Number(maxLen) || 160, 60), 200); const { text: content } = await callMetaResponses({apiKey, model:"muse-spark-1.3", instructions:`You write short promotional ad lines for local service businesses. Return ONLY a JSON array of objects: [{"label":"short chip text under 40 chars","prompt":"full ad under ${ml} chars"}]. Every prompt MUST include the exact service name and the business name. Tone: friendly, clear, action-oriented. No hashtags. No markdown fences.`, input:`Business: ${biz}
Service: ${service}
Write ${n} different ad prompts for a Text-to-Poster marketing tool. Each prompt must mention "${service}" and "${biz}".`, maxTokens:500, temperature:0.8}); const suggestions = parseSuggestionList(content, service, biz, ml).slice(0, n); if(!suggestions.length) throw new ApiError(502, "Empty suggestions"); return { suggestions, source: "muse" }; }

function parseSuggestionList(content, service, business, maxLen){
  const out = [];
  const trimmed = String(content || "").trim();
  try {
    const start = trimmed.indexOf("[");
    const end = trimmed.lastIndexOf("]");
    if(start >= 0 && end > start){
      const arr = JSON.parse(trimmed.slice(start, end + 1));
      if(Array.isArray(arr)){
        for(const item of arr){
          let prompt = "", label = "";
          if(typeof item === "string"){ prompt = item.trim(); label = prompt; }
          else if(item && typeof item === "object"){
            prompt = String(item.prompt || item.text || "").trim();
            label = String(item.label || prompt).trim();
          }
          if(!prompt) continue;
          if(!prompt.toLowerCase().includes(String(service).toLowerCase())) prompt = `${service}: ${prompt}`;
          if(!prompt.toLowerCase().includes(String(business).toLowerCase())) prompt = `${business} — ${prompt}`;
          prompt = prompt.slice(0, maxLen);
          label = (label || prompt).slice(0, 48);
          out.push({ label, prompt });
        }
      }
    }
  } catch {}
  if(!out.length){
    for(const line of trimmed.split(/\n+/)){
      let t = line.replace(/^[\d\-\*\.]+\s*/, "").replace(/^["']|["']$/g, "").trim();
      if(t.length < 20) continue;
      if(!t.toLowerCase().includes(String(service).toLowerCase())) t = `${service}: ${t}`;
      if(!t.toLowerCase().includes(String(business).toLowerCase())) t = `${business} — ${t}`;
      out.push({ label: t.slice(0, 42) + (t.length > 42 ? "…" : ""), prompt: t.slice(0, maxLen) });
    }
  }
  return out;
}

function localSuggestionFallback(service, business, count = 4){
  const biz = business || "Kap Carpentry";
  const list = [
    { label: `${service} · free estimate`, prompt: `${biz} — expert ${service.toLowerCase()}. Free estimates. Message us today!` },
    { label: `Quality ${service}`, prompt: `Quality ${service.toLowerCase()} by ${biz}. On time, fair prices. Book a free consult.` },
    { label: "Transform your space", prompt: `${biz} ${service}: transform your space this week. Message for a quote.` },
    { label: `Book ${biz}`, prompt: `Need ${service.toLowerCase()}? Book ${biz} today — free on-site estimate.` }
  ];
  return list.slice(0, count);
}

const defaultProviders={ caption:generateMetaCaption, poster:generateMetaPoster, video:generateFalVideo, suggest:generateMetaSuggestions };
export async function handleMarketingRequest(req,res,action,providers=defaultProviders){
  if(req.method!=="POST"){ res.setHeader("Allow","POST"); return sendJson(res,405,{error:"Use POST"}); }
  if(!isAllowedOrigin(req)) return sendJson(res,403,{error:"Cross-site not allowed"});
  try{
    const body=await readJson(req);
    const service=requiredText(body.service,"Service name",80);
    if(action==="suggest"){
      const business = typeof body.business === "string" && body.business.trim() ? body.business.trim().slice(0, 80) : "Kap Carpentry";
      const count = body.count;
      const maxLen = body.maxLen;
      const r = await providers.suggest({ service, business, count, maxLen });
        return sendJson(res, 200, r);
    }
    const prompt=requiredText(body.prompt,"Campaign prompt",MAX_PROMPT_LENGTH);
    if(action==="caption"){ const r=await providers.caption({service,prompt}); return sendJson(res,200,r); }
    if(action==="poster"){ const r=await providers.poster({service,prompt}); return sendJson(res,200,r); }
    if(action==="video"){ const imageDataUrl=body.imageDataUrl; toImageBuffer(imageDataUrl); const video=await providers.video({imageDataUrl,service,prompt}); res.writeHead(200,{"Content-Type":"video/mp4","Content-Length":String(video.length),"Cache-Control":"no-store","Content-Disposition":"inline; filename=service-buddy-video.mp4"}); return res.end(video); }
    return sendJson(res,404,{error:"Not found"});
  }catch(error){
    const status=error instanceof ApiError?error.status:500;
    const message=error instanceof ApiError?error.message:"Request failed";
    console.error("Marketing error:", error);
    return sendJson(res,status,{error:message});
  }
}
