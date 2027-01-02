import { handleFavorites } from "../lib/favorites.js";
import { signMerchantGalleryRows } from "../lib/merchant-gallery-storage.js";
const MAX_LIMIT = 100;
const MAX_MESSAGE_LENGTH = 4000;
const MAX_JSON_BODY_BYTES = 16 * 1024;

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(JSON.stringify(payload));
}

function getConfig() {
  const url = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "";
  if (!url || !key) return null;
  return { url, key, anonKey: process.env.SUPABASE_ANON_KEY || key };
}

export default async function handler(req, res) {
  const routeParams = new URL(req.url || "/", "http://localhost").searchParams;
  if (routeParams.get("resource") === "health") {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.setHeader("Allow", "GET, HEAD");
      return sendJson(res, 405, { status: "error", error: "Method not allowed" });
    }
    const configured = Boolean(
      process.env.SUPABASE_URL &&
      (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY)
    );
    return sendJson(res, configured ? 200 : 503, {
      status: configured ? "ok" : "degraded",
      service: "service-buddy-api",
      checks: { supabaseServerConfig: configured }
    });
  }
  if (routeParams.get("resource") === "messages") return handleMessages(req, res);
  if (routeParams.get("resource") === "profile") return handleMerchantProfile(req, res);
  if (routeParams.get("resource") === "favorites") return handleFavorites(req, res);
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  const config = getConfig();
  if (!config) return sendJson(res, 503, { error: "Merchant directory is not configured on the server." });

  try {
    const params = new URL(req.url || "/", "http://localhost").searchParams;
    const search = (params.get("search") || "").trim().slice(0, 100);
    const city = (params.get("city") || "").trim().slice(0, 80);
    const service = (params.get("service") || "").trim().slice(0, 80);
    const limit = Math.min(Math.max(Number.parseInt(params.get("limit") || "30", 10) || 30, 1), MAX_LIMIT);

    const query = new URLSearchParams({
      select: "id,public_id,name,slug,description,phone,address,city,province,logo_url,cover_image_url,is_verified,category:service_categories(name,slug),services:merchant_services!inner(id,name,description,price,price_unit)",
      is_active: "eq.true",
      order: "name.asc",
      limit: String(limit)
    });
    if (search) query.set("or", `(name.ilike.*${search.replace(/[(),.*]/g, " ")}*,description.ilike.*${search.replace(/[(),.*]/g, " ")}*)`);
    if (city) query.set("city", `ilike.*${city.replace(/[(),.*]/g, " ")}*`);
    if (service) {
      query.set("services.name", `ilike.*${service.replace(/[(),.*]/g, " ")}*`);
      query.set("services.is_active", "eq.true");
    } else {
      query.set("select", "id,public_id,name,slug,description,phone,address,city,province,logo_url,cover_image_url,is_verified,category:service_categories(name,slug),services:merchant_services(id,name,description,price,price_unit)");
    }

    const merchantHeaders = {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      Accept: "application/json"
    };
    let response = await fetch(`${config.url}/rest/v1/merchants?${query}`, {
      headers: merchantHeaders,
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) {
      const detail = await response.text();
      // Keep the directory browsable before the new public-ID migration is applied.
      if (detail.includes("public_id")) {
        query.set("select", query.get("select").replace("id,public_id,", "id,"));
        response = await fetch(`${config.url}/rest/v1/merchants?${query}`, {
          headers: merchantHeaders,
          signal: AbortSignal.timeout(12000)
        });
      } else {
        console.error("Supabase merchant query failed:", response.status, detail.slice(0, 300));
        return sendJson(res, 502, { error: "Could not load merchants." });
      }
    }
    if (!response.ok) {
      console.error("Supabase merchant query retry failed:", response.status, (await response.text()).slice(0, 300));
      return sendJson(res, 502, { error: "Could not load merchants." });
    }
    const merchants = await response.json();

    // Fetch gallery rows separately. The directory must remain available even
    // when a Supabase project has not exposed the merchant_gallery FK relation
    // to PostgREST yet (PGRST200).
    for (const merchant of merchants) merchant.gallery = [];
    const merchantIds = merchants.map((merchant) => merchant.id).filter(Boolean);
    if (merchantIds.length) {
      try {
        const galleryQuery = new URLSearchParams({
          select: "id,merchant_id,image_url,caption,sort_order",
          merchant_id: "in.(" + merchantIds.join(",") + ")",
          is_approved: "eq.true",
          order: "sort_order.asc,created_at.asc"
        });
        const galleryResponse = await fetch(`${config.url}/rest/v1/merchant_gallery?${galleryQuery}`, {
          headers: {
            apikey: config.key,
            Authorization: `Bearer ${config.key}`,
            Accept: "application/json"
          },
          signal: AbortSignal.timeout(8000)
        });
        if (galleryResponse.ok) {
          const galleryRows = await galleryResponse.json();
          const signedGalleryRows = await signMerchantGalleryRows(config, galleryRows);
          const galleriesByMerchant = new Map();
          for (const row of signedGalleryRows) {
            if (!galleriesByMerchant.has(row.merchant_id)) galleriesByMerchant.set(row.merchant_id, []);
            galleriesByMerchant.get(row.merchant_id).push(row);
          }
          for (const merchant of merchants) {
            merchant.gallery = galleriesByMerchant.get(merchant.id) || [];
          }
        } else {
          console.warn("Merchant gallery query skipped:", galleryResponse.status, (await galleryResponse.text()).slice(0, 240));
        }
      } catch (galleryError) {
        console.warn("Merchant gallery query skipped:", galleryError.message || galleryError);
      }
    }

    return sendJson(res, 200, { merchants, count: merchants.length });
  } catch (error) {
    console.error("Merchant API error:", error);
    return sendJson(res, 500, { error: "Unexpected merchant directory error." });
  }
}


function validUuid(value){return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value||""));}
function text(value,max){return typeof value==="string"?value.trim().slice(0,max):"";}
async function readJsonBody(req) {
  const tooLarge = () => {
    const error = new Error("Request body is too large.");
    error.statusCode = 413;
    return error;
  };
  const invalidJson = () => {
    const error = new Error("Request body must contain valid JSON.");
    error.statusCode = 400;
    return error;
  };
  if (req.body && typeof req.body === "object") {
    if (Buffer.byteLength(JSON.stringify(req.body), "utf8") > MAX_JSON_BODY_BYTES) throw tooLarge();
    return req.body;
  }
  if (typeof req.body === "string" && req.body.trim()) {
    if (Buffer.byteLength(req.body, "utf8") > MAX_JSON_BODY_BYTES) throw tooLarge();
    try { return JSON.parse(req.body); } catch { throw invalidJson(); }
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let rejected = false;
    req.on("data", (chunk) => {
      if (rejected) return;
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.length;
      if (size > MAX_JSON_BODY_BYTES) {
        rejected = true;
        chunks.length = 0;
        reject(tooLarge());
        return;
      }
      chunks.push(buffer);
    });
    req.on("end", () => {
      if (rejected) return;
      if (!size) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
      catch { reject(invalidJson()); }
    });
    req.on("error", (error) => { if (!rejected) reject(error); });
  });
}
async function rest(config,path,options={}) {
  const response=await fetch(config.url+"/rest/v1/"+path,{
    ...options,headers:{apikey:config.key,Authorization:"Bearer "+config.key,Accept:"application/json",...(options.headers||{})},
    signal:AbortSignal.timeout(12000)
  });
  const body=await response.text();
  if(!response.ok) throw new Error("Messaging database request failed ("+response.status+"): "+body.slice(0,240));
  return body?JSON.parse(body):[];
}
async function handleMessages(req,res){
  if(!["GET","POST"].includes(req.method)){res.setHeader("Allow","GET, POST");return sendJson(res,405,{error:"Method not allowed"});}
  const config=getConfig();
  if(!config)return sendJson(res,503,{error:"Messaging is not configured on the server."});
  try{
    const token=String(req.headers.authorization||"").match(/^Bearer\s+(.+)$/i)?.[1]||"";
    if(!token)return sendJson(res,401,{error:"Sign in to use private messages."});
    const auth=await fetch(config.url+"/auth/v1/user",{headers:{apikey:config.anonKey,Authorization:"Bearer "+token,Accept:"application/json"},signal:AbortSignal.timeout(10000)});
    if(!auth.ok)return sendJson(res,401,{error:"Your session expired. Please sign in again."});
    const user=await auth.json();
    const linked=await rest(config,"merchants?select=id,public_id,name,logo_url,auth_user_id&auth_user_id=eq."+encodeURIComponent(user.id)+"&limit=1");
    const merchant=linked[0]||null;
    const isMerchant=!!merchant;
    if(!isMerchant){
      const role=String(user.user_metadata?.account_type||user.user_metadata?.role||user.app_metadata?.role||"").toLowerCase();
      if(role==="merchant")return sendJson(res,403,{error:"Use your linked merchant account to access merchant messages."});
    }
    if(req.method==="GET"){
      const params=new URL(req.url||"/","http://localhost").searchParams;
      const conversationId=params.get("conversationId")||"";
      if(conversationId){
        if(!validUuid(conversationId))return sendJson(res,400,{error:"Invalid conversation."});
        const rows=await rest(config,"message_conversations?select=id,merchant_id,customer_id&id=eq."+conversationId+"&limit=1");
        const c=rows[0];
        if(!c||(!isMerchant&&c.customer_id!==user.id)||(isMerchant&&c.merchant_id!==merchant.id))return sendJson(res,404,{error:"Conversation not found."});
        const messages=await rest(config,"private_messages?select=id,sender_id,body,created_at,read_at&conversation_id=eq."+conversationId+"&order=created_at.asc&limit=200");
        if(isMerchant){
          await rest(config,"private_messages?read_at=is.null&sender_id=eq."+encodeURIComponent(c.customer_id)+"&conversation_id=eq."+conversationId,{method:"PATCH",headers:{"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify({read_at:new Date().toISOString()})});
        }else{
          await rest(config,"private_messages?read_at=is.null&sender_id=neq."+encodeURIComponent(user.id)+"&conversation_id=eq."+conversationId,{method:"PATCH",headers:{"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify({read_at:new Date().toISOString()})});
        }
        return sendJson(res,200,{messages});
      }
      const query=isMerchant
        ?"message_conversations?select=id,merchant_id,customer_id,created_at,last_message_at&merchant_id=eq."+merchant.id+"&order=last_message_at.desc&limit=100"
        :"message_conversations?select=id,merchant_id,customer_id,created_at,last_message_at&customer_id=eq."+user.id+"&order=last_message_at.desc&limit=100";
      const conversations=await rest(config,query);
      const result=[];
      for(const c of conversations){
        const m=await rest(config,"merchants?select=id,public_id,name,logo_url&id=eq."+c.merchant_id+"&limit=1".replace("& ","&"));
        const last=await rest(config,"private_messages?select=body,sender_id,created_at,read_at&conversation_id=eq."+c.id+"&order=created_at.desc&limit=1");
        const unread=await rest(config,"private_messages?select=id&conversation_id=eq."+c.id+"&sender_id="+(isMerchant?"eq."+c.customer_id:"neq."+user.id)+"&read_at=is.null&limit=50");
        const customerLabel = isMerchant ? "Customer (" + (c.customer_id ? String(c.customer_id).slice(0, 8).toUpperCase() : "User") + ")" : null;
        result.push({...c,merchant:m[0]||null,customer_label:customerLabel,last_message:last[0]||null,unread_count:unread.length});
      }
      return sendJson(res,200,{conversations:result,accountType:isMerchant?"merchant":"customer",merchant:merchant?{id:merchant.id,public_id:merchant.public_id,name:merchant.name}:null});
    }
    const body = await readJsonBody(req);
    const message=text(body.message,MAX_MESSAGE_LENGTH);
    const startOnly=body.action==="start";
    if(!message&&!startOnly)return sendJson(res,400,{error:"Write a message first."});
    let conversationId=text(body.conversationId,36);
    if(!conversationId&& !isMerchant){
      const merchantId=text(body.merchantId,36);
      if(!validUuid(merchantId))return sendJson(res,400,{error:"Invalid merchant."});
      const target=await rest(config,"merchants?select=id,public_id,is_active&id=eq."+merchantId+"&is_active=eq.true&limit=1");
      if(!target.length)return sendJson(res,404,{error:"This merchant is not available."});
      const existing=await rest(config,"message_conversations?select=id&merchant_id=eq."+merchantId+"&customer_id=eq."+user.id+"&limit=1");
      if(existing.length)conversationId=existing[0].id;
      else{
        const created=await rest(config,"message_conversations",{method:"POST",headers:{"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify({merchant_id:merchantId,customer_id:user.id})});
        conversationId=created[0]?.id||"";
      }
    }
    if(!validUuid(conversationId))return sendJson(res,400,{error:"Choose a conversation first."});
    const crows=await rest(config,"message_conversations?select=id,merchant_id,customer_id&id=eq."+conversationId+"&limit=1");
    const c=crows[0];
    if(!c||(!isMerchant&&c.customer_id!==user.id)||(isMerchant&&c.merchant_id!==merchant.id))return sendJson(res,403,{error:"You are not a participant in this conversation."});
    if(startOnly)return sendJson(res,200,{conversationId});
    const inserted=await rest(config,"private_messages",{method:"POST",headers:{"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify({conversation_id:conversationId,sender_id:user.id,body:message})});
    await rest(config,"message_conversations?id=eq."+conversationId,{method:"PATCH",headers:{"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify({last_message_at:new Date().toISOString()})});
    return sendJson(res,201,{message:inserted[0],conversationId});
  }catch(error){if(error.statusCode===413||error.statusCode===400)return sendJson(res,error.statusCode,{error:error.message});console.error("Private messaging error:",error);return sendJson(res,500,{error:"Could not complete this messaging request. Please try again."});}
}



async function handleMerchantProfile(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return sendJson(res, 405, { error: "Method not allowed" }); }
  const config = getConfig();
  if (!config || !config.anonKey) return sendJson(res, 503, { error: "Merchant profile service is not configured." });
  try {
    const token = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1] || "";
    if (!token) return sendJson(res, 401, { error: "Sign in to manage your merchant profile." });
    const authResponse = await fetch(config.url + "/auth/v1/user", {
      headers: { apikey: config.anonKey, Authorization: "Bearer " + token, Accept: "application/json" },
      signal: AbortSignal.timeout(10000)
    });
    if (!authResponse.ok) return sendJson(res, 401, { error: "Your session expired. Please sign in again." });
    const user = await authResponse.json();
    const role = String(user.user_metadata?.account_type || user.user_metadata?.role || user.app_metadata?.role || "").toLowerCase();
    if (role !== "merchant") return sendJson(res, 403, { error: "A merchant account is required." });
    const body = await readJsonBody(req);
    let rows = await rest(config, "merchants?select=id,name,category_id,city,province,auth_user_id,is_active&auth_user_id=eq." + encodeURIComponent(user.id) + "&limit=1");
    let merchant = rows[0] || null;
    if (!merchant && user.email) {
      rows = await rest(config, "merchants?select=id,name,category_id,city,province,auth_user_id,is_active&email=ilike." + encodeURIComponent(user.email) + "&auth_user_id=is.null&limit=1");
      merchant = rows[0] || null;
    }
    if (body.action === "profile") {
      const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
      const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 30) : "";
      const email = typeof body.email === "string" ? body.email.trim().slice(0, 120) : "";
      const avatarUrl = typeof body.avatarUrl === "string" ? body.avatarUrl.trim().slice(0, 2000) : "";
      const cityInput = typeof body.city === "string" ? body.city.trim().slice(0, 80) : "";
      const provinceInput = typeof body.province === "string" ? body.province.trim().slice(0, 80) : "";
      const categoryName = text(body.category, 80).toLowerCase();
      let categorySlug = "";
      if (/plumb/.test(categoryName)) categorySlug = "plumbing";
      else if (/electric/.test(categoryName)) categorySlug = "electrical";
      else if (/air.?con|air conditioning/.test(categoryName)) categorySlug = "air-conditioning";
      else if (/appliance/.test(categoryName)) categorySlug = "appliance-repair";
      else if (/clean|laundry/.test(categoryName)) categorySlug = "cleaning";
      else if (/barber|beauty|massage|nail|makeup|hair|facial|eyelash|eyebrow/.test(categoryName)) categorySlug = "beauty-wellness";
      else if (/motorcycle|mechanic|automotive/.test(categoryName)) categorySlug = "automotive";
      else if (/pest/.test(categoryName)) categorySlug = "pest-control";
      else if (/computer|technology|it support/.test(categoryName)) categorySlug = "it-computer";
      else if (/cater/.test(categoryName)) categorySlug = "catering";
      else if (/event/.test(categoryName)) categorySlug = "events";
      else if (categoryName) categorySlug = "home-repair";
      const categoryRows = categorySlug
        ? await rest(config, "service_categories?select=id&slug=eq." + encodeURIComponent(categorySlug) + "&limit=1")
        : [];
      const categoryId = categoryRows[0]?.id || merchant?.category_id || null;
      const city = cityInput || merchant?.city || "";
      const province = provinceInput || merchant?.province || "Philippines";
      if (!name || !email || !city) return sendJson(res, 400, { error: "Business name and city are required." });
      const values = { auth_user_id: user.id, name, phone, email, city, province, category_id: categoryId, logo_url: avatarUrl || null };
      if (merchant) {
        const updated = await rest(config, "merchants?id=eq." + merchant.id, {
          method: "PATCH", headers: { "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(values)
        });
        merchant = updated[0] || { ...merchant, ...values };
      } else {
        const slugBase = name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "merchant";
        const inserted = await rest(config, "merchants", {
          method: "POST", headers: { "Content-Type": "application/json", Prefer: "return=representation" },
          body: JSON.stringify({ ...values, slug: slugBase + "-" + user.id.slice(0, 8), city, province: province || "Philippines", is_active: false })
        });
        merchant = inserted[0] || null;
      }
      if (!merchant?.id) throw new Error("Supabase did not return the merchant directory record.");
      return sendJson(res, 200, { merchant, pendingDirectorySetup: !merchant.is_active });
    }
    if (body.action === "services") {
      if (!merchant?.id) return sendJson(res, 409, { error: "Save your merchant profile before saving services." });
      if (!Array.isArray(body.services) || body.services.length > 40) return sendJson(res, 400, { error: "Invalid service selection." });
      const normalizedServices = body.services.map(value => {
        if (typeof value === "string") return { name: value.trim().slice(0, 80), hasPrice: false, price: null };
        if (!value || typeof value !== "object") return null;
        const name = typeof value.name === "string" ? value.name.trim().slice(0, 80) : "";
        const hasPrice = Object.prototype.hasOwnProperty.call(value, "price");
        const numericPrice = !hasPrice || value.price === "" || value.price == null ? null : Number(value.price);
        return name && (numericPrice === null || (Number.isFinite(numericPrice) && numericPrice >= 0))
          ? { name, hasPrice, price: numericPrice }
          : null;
      }).filter(Boolean);
      const services = [...new Map(normalizedServices.map(item => [item.name.toLowerCase(), item])).values()];
      if (services.length) {
        await rest(config, "merchant_services?on_conflict=merchant_id,name", {
          method: "POST", headers: { "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify(services.map(item => ({
            merchant_id: merchant.id,
            name: item.name,
            is_active: true,
            ...(item.hasPrice ? { price: item.price, price_unit: null } : {})
          })))
        });
        const keep = services.map(item => '"' + item.name.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"').join(",");
        await rest(config, "merchant_services?merchant_id=eq." + merchant.id + "&name=not.in.(" + encodeURIComponent(keep) + ")", {
          method: "DELETE", headers: { Prefer: "return=minimal" }
        });
      } else {
        await rest(config, "merchant_services?merchant_id=eq." + merchant.id, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      }
      return sendJson(res, 200, { merchantId: merchant.id, saved: services.length });
    }
    return sendJson(res, 400, { error: "Unknown merchant profile action." });
  } catch (error) {
    console.error("Merchant profile API error:", error);
    return sendJson(res, error.statusCode || 500, { error: error.message || "Could not update merchant profile." });
  }
}
