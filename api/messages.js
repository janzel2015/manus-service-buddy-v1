const MAX_MESSAGE_LENGTH = 4000;

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff" });
  res.end(JSON.stringify(payload));
}
function getConfig() {
  const url=(process.env.SUPABASE_URL||"").replace(/\/$/,"");
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SECRET_KEY||"";
  const anonKey=process.env.SUPABASE_ANON_KEY||key;
  return url&&key?{url,key,anonKey}:null;
}
function validUuid(value){return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value||""));}
function text(value,max){return typeof value==="string"?value.trim().slice(0,max):"";}
async function rest(config,path,options={}) {
  const response=await fetch(config.url+"/rest/v1/"+path,{
    ...options,headers:{apikey:config.key,Authorization:"Bearer "+config.key,Accept:"application/json",...(options.headers||{})},
    signal:AbortSignal.timeout(12000)
  });
  const body=await response.text();
  if(!response.ok) throw new Error("Messaging database request failed ("+response.status+"): "+body.slice(0,240));
  return body?JSON.parse(body):[];
}
export default async function handler(req,res){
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
      const providers=Array.isArray(user.app_metadata?.providers)?user.app_metadata.providers.map(x=>String(x).toLowerCase()):[];
      const provider=String(user.app_metadata?.provider||"").toLowerCase();
      if(provider!=="google"&&!providers.includes("google"))return sendJson(res,403,{error:"Customer messaging requires a Google sign-in."});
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
        const m=await rest(config,"merchants?select=id,public_id,name,logo_url& id=eq."+c.merchant_id+"&limit=1".replace("& ","&"));
        const last=await rest(config,"private_messages?select=body,sender_id,created_at,read_at&conversation_id=eq."+c.id+"&order=created_at.desc&limit=1");
        const unread=await rest(config,"private_messages?select=id&conversation_id=eq."+c.id+"&sender_id="+(isMerchant?"eq."+c.customer_id:"neq."+user.id)+"&read_at=is.null&limit=50");
        result.push({...c,merchant:m[0]||null,last_message:last[0]||null,unread_count:unread.length});
      }
      return sendJson(res,200,{conversations:result,accountType:isMerchant?"merchant":"customer",merchant:merchant?{id:merchant.id,public_id:merchant.public_id,name:merchant.name}:null});
    }
    const body=req.body&&typeof req.body==="object"?req.body:JSON.parse(typeof req.body==="string"?req.body:"{}");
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
  }catch(error){console.error("Private messaging error:",error);return sendJson(res,500,{error:"Could not complete this messaging request. Please try again."});}
}
