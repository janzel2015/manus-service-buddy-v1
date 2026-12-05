
const MAX_JSON_BYTES = Math.floor(4.4 * 1024 * 1024);
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_PROMPT_LENGTH = 2400;
const META_IMAGE_ENDPOINT = "https://api.meta.ai/v1/images/generations";
const META_CHAT_ENDPOINT = "https://api.meta.ai/v1/chat/completions";
const PROVIDER_TIMEOUT = 90000;

class ApiError extends Error { constructor(s,m){ super(m); this.status=s; } }
function sendJson(res,status,payload){ res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}); res.end(JSON.stringify(payload)); }
function isAllowedOrigin(req){ const origin=req.headers.origin; if(!origin) return req.headers["sec-fetch-site"]!=="cross-site"; try{ const oh=new URL(origin).host.toLowerCase(); const fh=String(req.headers["x-forwarded-host"]||"").split(",")[0].trim(); const rh=(fh||req.headers.host||"").toLowerCase(); return Boolean(rh)&&oh===rh; }catch{ return false; } }
async function readJson(req){ if(req.body&&typeof req.body==="object") return req.body; const chunks=[]; for await(const c of req) chunks.push(c); return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
function requiredText(v,l,m=MAX_PROMPT_LENGTH){ if(typeof v!=="string") throw new ApiError(400,`${l} required`); const t=v.trim(); if(!t||t.length>m) throw new ApiError(400,`${l} 1-${m}`); return t; }
function toImageBuffer(dataUrl){ const match=dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/); if(!match) throw new ApiError(400,"Poster must be PNG/JPEG/WebP"); const img=Buffer.from(match[2],"base64"); if(!img.length||img.length>MAX_IMAGE_BYTES) throw new ApiError(413,"Poster <=3MB"); return { image:img, mimeType:match[1], dataUrl }; }
async function readProviderError(r){ let d=""; try{d=(await r.clone().text()).slice(0,500);}catch{} return `Meta ${r.status}: ${d}`; }
async function generateMetaPoster({service,prompt}){ const apiKey=process.env.MODEL_API_KEY; if(!apiKey) throw new ApiError(503,"Poster not configured"); const res=await fetch(META_IMAGE_ENDPOINT,{method:"POST",headers:{Authorization:`Bearer ${apiKey}`,"Content-Type":"application/json"},body:JSON.stringify({model:"muse-image-1.0",prompt:`Create a polished vertical social media advertising poster background for ${service}. ${prompt}. Show an inviting, realistic scene that communicates quality and trust. Leave clean negative space for text overlays. Do not include text, letters, logos, prices, or watermarks.`,output_format:"png",tool_enablement:{enable_image_search:false,enable_shell:false,enable_web_search:false}}),signal:AbortSignal.timeout(PROVIDER_TIMEOUT)}); if(!res.ok) throw new ApiError(res.status>=500?502:400, await readProviderError(res)); const data=await res.json(); const img=data?.data?.[0]; if(typeof img?.b64_json==="string"){ const mt=img.mime_type==="image/jpeg"||img.mime_type==="image/webp"?img.mime_type:"image/png"; return {imageDataUrl:`data:${mt};base64,${img.b64_json}`}; } throw new ApiError(502,"Meta no image"); }
async function generateMetaCaption({service,prompt}){ const apiKey=process.env.MODEL_API_KEY; if(!apiKey) throw new ApiError(503,"Caption not configured"); const res=await fetch(META_CHAT_ENDPOINT,{method:"POST",headers:{Authorization:`Bearer ${apiKey}`,"Content-Type":"application/json"},body:JSON.stringify({model:"muse-spark-1.3",messages:[{role:"developer",content:"Write one concise, friendly social-media advertisement caption for a local service business, followed by 4 to 6 relevant hashtags. Do not invent contact details, prices, guarantees, or offers that were not supplied. Return only the caption and hashtags."},{role:"user",content:`Service: ${service}\nCampaign brief: ${prompt}`}],max_tokens:180,temperature:0.7}),signal:AbortSignal.timeout(45000)}); if(!res.ok) throw new ApiError(res.status>=500?502:400, await readProviderError(res)); const data=await res.json(); const cap=data?.choices?.[0]?.message?.content; if(!cap?.trim()) throw new ApiError(502,"Empty caption"); return {caption:cap.trim().slice(0,1600)}; }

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

const defaultProviders={ caption:generateMetaCaption, poster:generateMetaPoster, video:generateFalVideo };
export async function handleMarketingRequest(req,res,action,providers=defaultProviders){
  if(req.method!=="POST"){ res.setHeader("Allow","POST"); return sendJson(res,405,{error:"Use POST"}); }
  if(!isAllowedOrigin(req)) return sendJson(res,403,{error:"Cross-site not allowed"});
  try{
    const body=await readJson(req);
    const service=requiredText(body.service,"Service name",80);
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
