
const MAX_JSON_BYTES = Math.floor(4.4 * 1024 * 1024);
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_PROMPT_LENGTH = 2400;
const META_IMAGE_ENDPOINT = "https://api.meta.ai/v1/images/generations";
const META_CHAT_ENDPOINT = "https://api.meta.ai/v1/chat/completions";
const PROVIDER_TIMEOUT = 90000;

/** Meta Muse key: MODEL_API_KEY preferred; MODAL_API_KEY accepted as alias */
function getMetaApiKey() {
  const k = (process.env.MODEL_API_KEY || process.env.MODAL_API_KEY || "").trim().replace(/^["']|["']$/g, "");
  return k || "";
}


class ApiError extends Error { constructor(s,m){ super(m); this.status=s; } }
function sendJson(res,status,payload){ res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}); res.end(JSON.stringify(payload)); }
function isAllowedOrigin(req){ const origin=req.headers.origin; if(!origin) return req.headers["sec-fetch-site"]!=="cross-site"; try{ const oh=new URL(origin).host.toLowerCase(); const fh=String(req.headers["x-forwarded-host"]||"").split(",")[0].trim(); const rh=(fh||req.headers.host||"").toLowerCase(); return Boolean(rh)&&oh===rh; }catch{ return false; } }
async function readJson(req){ if(req.body&&typeof req.body==="object") return req.body; const chunks=[]; for await(const c of req) chunks.push(c); return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
function requiredText(v,l,m=MAX_PROMPT_LENGTH){ if(typeof v!=="string") throw new ApiError(400,`${l} required`); const t=v.trim(); if(!t||t.length>m) throw new ApiError(400,`${l} 1-${m}`); return t; }
function toImageBuffer(dataUrl){ const match=dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/); if(!match) throw new ApiError(400,"Poster must be PNG/JPEG/WebP"); const img=Buffer.from(match[2],"base64"); if(!img.length||img.length>MAX_IMAGE_BYTES) throw new ApiError(413,"Poster <=3MB"); return { image:img, mimeType:match[1], dataUrl }; }
async function readProviderError(r){ let d=""; try{d=(await r.clone().text()).slice(0,500);}catch{} return `Meta ${r.status}: ${d}`; }
async function generateMetaPoster({service,prompt}){ const apiKey=getMetaApiKey(); if(!apiKey) throw new ApiError(503,"Poster not configured (set MODEL_API_KEY or MODAL_API_KEY)"); const res=await fetch(META_IMAGE_ENDPOINT,{method:"POST",headers:{Authorization:`Bearer ${apiKey}`,"Content-Type":"application/json"},body:JSON.stringify({model:"muse-image-1.0",prompt:`Create a polished vertical social media advertising poster background for ${service}. ${prompt}. Show an inviting, realistic scene that communicates quality and trust. Leave clean negative space for text overlays. Do not include text, letters, logos, prices, or watermarks.`,output_format:"png",tool_enablement:{enable_image_search:false,enable_shell:false,enable_web_search:false}}),signal:AbortSignal.timeout(PROVIDER_TIMEOUT)}); if(!res.ok) throw new ApiError(res.status>=500?502:400, await readProviderError(res)); const data=await res.json(); const img=data?.data?.[0]; if(typeof img?.b64_json==="string"){ const mt=img.mime_type==="image/jpeg"||img.mime_type==="image/webp"?img.mime_type:"image/png"; return {imageDataUrl:`data:${mt};base64,${img.b64_json}`}; } throw new ApiError(502,"Meta no image"); }
async function generateMetaCaption({service,prompt}){ const apiKey=getMetaApiKey(); if(!apiKey) throw new ApiError(503,"Caption not configured (set MODEL_API_KEY or MODAL_API_KEY)"); const res=await fetch(META_CHAT_ENDPOINT,{method:"POST",headers:{Authorization:`Bearer ${apiKey}`,"Content-Type":"application/json"},body:JSON.stringify({model:"muse-spark-1.3",messages:[{role:"developer",content:"Write one concise, friendly social-media advertisement caption for a local service business, followed by 4 to 6 relevant hashtags. Do not invent contact details, prices, guarantees, or offers that were not supplied. Return only the caption and hashtags."},{role:"user",content:`Service: ${service}\nCampaign brief: ${prompt}`}],max_tokens:180,temperature:0.7}),signal:AbortSignal.timeout(45000)}); if(!res.ok) throw new ApiError(res.status>=500?502:400, await readProviderError(res)); const data=await res.json(); const cap=data?.choices?.[0]?.message?.content; if(!cap?.trim()) throw new ApiError(502,"Empty caption"); return {caption:cap.trim().slice(0,1600)}; }

async function generateFalVideo({imageDataUrl, service, prompt}){
  const falKey=(process.env.FAL_KEY||"").trim().replace(/"/g,"");
  if(!falKey) throw new ApiError(503,"FAL_KEY missing");
  const { dataUrl } = toImageBuffer(imageDataUrl);
  
  // Models that are known to exist and work with image_url as data URI
  const attempts = [
    {
      id: "fal-ai/kling-video/v2.1/master/image-to-video",
      body: { image_url: dataUrl, prompt: `${prompt}. Professional ad for ${service}, subtle motion, polished`, duration: "5", aspect_ratio: "9:16", negative_prompt: "text, logo, watermark" }
    },
    {
      id: "fal-ai/luma-dream-machine",
      body: { image_url: dataUrl, prompt: `${prompt} for ${service}, commercial style`, aspect_ratio: "9:16", loop: false }
    },
    {
      id: "fal-ai/wan/v2.2-a14b/image-to-video",
      body: { image_url: dataUrl, prompt: `${prompt} for ${service}`, negative_prompt: "text, watermark" }
    },
    {
      id: "fal-ai/minimax/hailuo-02/standard/image-to-video",
      body: { image_url: dataUrl, prompt: `${prompt}. Advertisement for ${service}` }
    }
  ];
  
  let lastErr=null;
  for(const {id, body} of attempts){
    try{
      console.log(`Trying fal ${id}...`);
      const submitRes=await fetch(`https://queue.fal.run/${id}`,{
        method:"POST",
        headers:{ Authorization:`Key ${falKey}`, "Content-Type":"application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT)
      });
      const txt=await submitRes.text();
      console.log(`${id} status ${submitRes.status}: ${txt.slice(0,800)}`);
      if(!submitRes.ok){
        lastErr=new Error(`${id} ${submitRes.status}: ${txt.slice(0,500)}`);
        continue;
      }
      let data; try{ data=JSON.parse(txt); }catch{ data={}; }
      let videoUrl=data.video?.url || data.output?.video?.url || data.video_url || data.output?.url;
      const reqId=data.request_id;
      const respUrl=data.response_url || (reqId ? `https://queue.fal.run/${id}/requests/${reqId}` : null);
      
      if(!videoUrl && respUrl){
        for(let i=0;i<24;i++){
          await new Promise(r=>setTimeout(r,3000));
          const pollRes=await fetch(respUrl,{ headers:{ Authorization:`Key ${falKey}` }, signal:AbortSignal.timeout(15000) });
          const pollTxt=await pollRes.text();
          console.log(`Poll ${id} ${i} ${pollRes.status}: ${pollTxt.slice(0,500)}`);
          if(pollRes.status===202) continue;
          if(!pollRes.ok) continue;
          try{
            const pd=JSON.parse(pollTxt);
            videoUrl=pd.video?.url || pd.output?.video?.url || pd.video_url || pd.output?.url || pd.video?.url;
            if(videoUrl) break;
            if(pd.status==="FAILED") throw new Error(`Fal job failed: ${pollTxt.slice(0,400)}`);
          }catch(e){ if(e.message.includes("Fal job failed")) throw e; }
        }
      }
      if(!videoUrl) throw new Error(`No video URL from ${id}: ${txt.slice(0,400)}`);
      console.log(`Downloading ${videoUrl}`);
      const vRes=await fetch(videoUrl,{ signal:AbortSignal.timeout(30000) });
      if(!vRes.ok) throw new Error(`Download ${vRes.status}`);
      const buf=Buffer.from(await vRes.arrayBuffer());
      if(!buf.length) throw new Error("Empty video");
      console.log(`Video OK ${buf.length} from ${id}`);
      return buf;
    }catch(e){
      console.warn(`${id} error:`, e.message);
      lastErr=e;
    }
  }
  throw new ApiError(502, `All fal models failed. Last: ${lastErr?.message?.slice(0,800)||"unknown"}. Check Vercel logs. Your FAL_KEY may have no credits or models need different plan. Try https://fal.ai/models`);
}


async function generateMetaSuggestions({service, business, count = 4, maxLen = 160}){
  const apiKey = getMetaApiKey();
  if(!apiKey) throw new ApiError(503, "Suggest not configured (set MODEL_API_KEY or MODAL_API_KEY)");
  const biz = (business && String(business).trim()) || "Kap Carpentry";
  const n = Math.min(Math.max(Number(count) || 4, 2), 6);
  const ml = Math.min(Math.max(Number(maxLen) || 160, 60), 200);
  const res = await fetch(META_CHAT_ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "muse-spark-1.3",
      messages: [
        {
          role: "developer",
          content: `You write short promotional ad lines for local service businesses. Return ONLY a JSON array of objects: [{"label":"short chip text under 40 chars","prompt":"full ad under ${ml} chars"}]. Every prompt MUST include the exact service name and the business name. Tone: friendly, clear, action-oriented. No hashtags. No markdown fences.`
        },
        {
          role: "user",
          content: `Business: ${biz}\nService: ${service}\nWrite ${n} different ad prompts for a Text-to-Poster marketing tool. Each prompt must mention "${service}" and "${biz}".`
        }
      ],
      max_tokens: 500,
      temperature: 0.8
    }),
    signal: AbortSignal.timeout(45000)
  });
  if(!res.ok) throw new ApiError(res.status >= 500 ? 502 : 400, await readProviderError(res));
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content || "";
  const suggestions = parseSuggestionList(content, service, biz, ml).slice(0, n);
  if(!suggestions.length) throw new ApiError(502, "Empty suggestions");
  return { suggestions, source: "muse" };
}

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
      try {
        const r = await providers.suggest({ service, business, count, maxLen });
        return sendJson(res, 200, r);
      } catch (e) {
        // Soft fallback so the UI still gets usable chips
        const suggestions = localSuggestionFallback(service, business, Number(count) || 4);
        return sendJson(res, 200, { suggestions, source: "local", warning: e instanceof ApiError ? e.message : "AI suggest unavailable" });
      }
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
