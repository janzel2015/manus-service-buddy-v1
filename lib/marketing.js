
const MAX_JSON_BYTES = Math.floor(4.4 * 1024 * 1024);
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_PROMPT_LENGTH = 2400;
const META_IMAGE_ENDPOINT = "https://api.meta.ai/v1/images/generations";
const META_CHAT_ENDPOINT = "https://api.meta.ai/v1/chat/completions";
const PROVIDER_TIMEOUT = 60000;

class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(payload));
}
function isAllowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return req.headers["sec-fetch-site"] !== "cross-site";
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const forwardedHost = String(req.headers["x-forwarded-host"] || "").split(",")[0].trim();
    const requestHost = (forwardedHost || req.headers.host || "").toLowerCase();
    return Boolean(requestHost) && originHost === requestHost;
  } catch { return false; }
}
async function readJson(req) {
  if (!String(req.headers["content-type"] || "").toLowerCase().startsWith("application/json")) throw new ApiError(415, "Send JSON.");
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = []; for await (const chunk of req) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
function requiredText(v,l,m=MAX_PROMPT_LENGTH){ if(typeof v!=="string") throw new ApiError(400, `${l} required`); const t=v.trim(); if(!t||t.length>m) throw new ApiError(400, `${l} 1-${m}`); return t; }
function toImageBuffer(dataUrl){
  if(typeof dataUrl!=="string") throw new ApiError(400, "Create poster first");
  const match=dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if(!match) throw new ApiError(400, "Poster must be PNG/JPEG/WebP");
  const img=Buffer.from(match[2],"base64");
  if(!img.length||img.length>MAX_IMAGE_BYTES) throw new ApiError(413, "Poster must be <=3MB");
  return { image: img, mimeType: match[1], dataUrl };
}
async function readProviderError(r){ let d=""; try{d=(await r.clone().text()).slice(0,500);}catch{} console.error(r.status,d); if(r.status===401||r.status===403) return `Meta 401/403: ${d}`; return `Meta ${r.status}: ${d}`; }
async function generateMetaPoster({service,prompt}){
  const apiKey=process.env.MODEL_API_KEY; if(!apiKey) throw new ApiError(503,"Poster not configured");
  const res=await fetch(META_IMAGE_ENDPOINT,{method:"POST",headers:{Authorization:`Bearer ${apiKey}`,"Content-Type":"application/json"},body:JSON.stringify({model:"muse-image-1.0",prompt:`Create a polished vertical social media advertising poster background for ${service}. ${prompt}. Show an inviting, realistic scene that communicates quality and trust. Leave clean negative space for text overlays. Do not include text, letters, logos, prices, or watermarks.`,output_format:"png",tool_enablement:{enable_image_search:false,enable_shell:false,enable_web_search:false}}),signal:AbortSignal.timeout(PROVIDER_TIMEOUT)});
  if(!res.ok) throw new ApiError(res.status>=500?502:400, await readProviderError(res));
  const data=await res.json(); const img=data?.data?.[0]; if(typeof img?.b64_json==="string"){ const mt=img.mime_type==="image/jpeg"||img.mime_type==="image/webp"?img.mime_type:"image/png"; return {imageDataUrl:`data:${mt};base64,${img.b64_json}`}; }
  throw new ApiError(502,"Meta no image");
}
async function generateMetaCaption({service,prompt}){
  const apiKey=process.env.MODEL_API_KEY; if(!apiKey) throw new ApiError(503,"Caption not configured");
  const res=await fetch(META_CHAT_ENDPOINT,{method:"POST",headers:{Authorization:`Bearer ${apiKey}`,"Content-Type":"application/json"},body:JSON.stringify({model:"muse-spark-1.3",messages:[{role:"developer",content:"Write one concise, friendly social-media advertisement caption for a local service business, followed by 4 to 6 relevant hashtags. Do not invent contact details, prices, guarantees, or offers that were not supplied. Return only the caption and hashtags."},{role:"user",content:`Service: ${service}\nCampaign brief: ${prompt}`}],max_tokens:180,temperature:0.7}),signal:AbortSignal.timeout(45000)});
  if(!res.ok) throw new ApiError(res.status>=500?502:400, await readProviderError(res));
  const data=await res.json(); const cap=data?.choices?.[0]?.message?.content; if(!cap?.trim()) throw new ApiError(502,"Empty caption"); return {caption:cap.trim().slice(0,1600)};
}
async function generateFalVideo({imageDataUrl, service, prompt}){
  const falKey=(process.env.FAL_KEY||"").trim().replace(/"/g,"");
  if(!falKey) throw new ApiError(503,"FAL_KEY missing. Add fal.ai API key in Vercel as FAL_KEY");
  const { image, mimeType, dataUrl } = toImageBuffer(imageDataUrl);
  console.log("Fal direct - image", image.length, mimeType);
  
  // Use data URI directly - fal accepts it, avoids storage upload 413
  // If too large, model will compress, but try direct
  const image_url = dataUrl; // data:image/png;base64,...
  
  const models = [
    { id: "fal-ai/wan-2.1-i2v-14b", payload: { image_url, prompt: `${prompt}. Professional advertisement for ${service}, subtle motion, polished commercial`, negative_prompt: "text, watermark, logo, blurry", num_frames: 81, num_inference_steps: 30 } },
    { id: "fal-ai/wan-i2v", payload: { image_url, prompt: `${prompt} for ${service}`, negative_prompt: "text, logo" } },
    { id: "fal-ai/stable-video-diffusion", payload: { image_url, motion_bucket_id: 127, cond_aug: 0.02, steps: 25 } }
  ];
  
  let lastErr=null;
  for(const {id, payload} of models){
    try{
      console.log(`Trying ${id} with direct data URI...`);
      const submitRes=await fetch(`https://queue.fal.run/${id}`,{
        method:"POST",
        headers:{ Authorization:`Key ${falKey}`, "Content-Type":"application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT)
      });
      const text=await submitRes.text();
      console.log(`${id} submit ${submitRes.status}:`, text.slice(0,600));
      if(!submitRes.ok){
        lastErr=new Error(`${id} ${submitRes.status}: ${text.slice(0,400)}`);
        if(submitRes.status===422 || submitRes.status===400) continue; // try next model
        throw lastErr;
      }
      let submitData; try{ submitData=JSON.parse(text); }catch{ throw new Error(`Invalid JSON from ${id}: ${text.slice(0,300)}`); }
      
      // Get video URL - may be immediate or queued
      let videoUrl = submitData.video?.url || submitData.output?.video?.url || submitData.video_url;
      let requestId = submitData.request_id;
      let responseUrl = submitData.response_url;
      
      if(!videoUrl && requestId){
        const pollUrl = responseUrl || `https://queue.fal.run/${id}/requests/${requestId}`;
        console.log(`Polling ${pollUrl}`);
        for(let i=0;i<20;i++){
          await new Promise(r=>setTimeout(r,2500));
          const pollRes=await fetch(pollUrl,{ headers:{ Authorization:`Key ${falKey}` }, signal:AbortSignal.timeout(15000) });
          const pollText=await pollRes.text();
          console.log(`Poll ${i} ${pollRes.status}:`, pollText.slice(0,400));
          if(pollRes.status===202) continue;
          if(!pollRes.ok) continue;
          try{
            const pd=JSON.parse(pollText);
            videoUrl=pd.video?.url || pd.output?.video?.url || pd.video_url || pd.output?.url;
            if(videoUrl) break;
            if(pd.status==="COMPLETED" && !videoUrl){ lastErr=new Error(`Completed but no URL: ${pollText.slice(0,400)}`); break; }
          }catch{}
        }
      }
      
      if(!videoUrl) throw new Error(`No video URL from ${id}, response: ${text.slice(0,400)}`);
      
      console.log("Downloading video:", videoUrl);
      const vRes=await fetch(videoUrl,{ signal:AbortSignal.timeout(30000) });
      if(!vRes.ok) throw new Error(`Download failed ${vRes.status}`);
      const buf=Buffer.from(await vRes.arrayBuffer());
      if(!buf.length) throw new Error("Empty video");
      console.log(`Video OK ${buf.length} bytes from ${id}`);
      return buf;
    }catch(e){
      console.warn(`${id} failed:`, e.message);
      lastErr=e;
      continue;
    }
  }
  throw new ApiError(502, `Fal video failed after trying all models: ${lastErr?.message?.slice(0,800)||"unknown"}`);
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
