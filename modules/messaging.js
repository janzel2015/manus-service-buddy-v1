/* Messaging module: private inbox, threads, unread polling */

let activePrivateConversation = "";
let pendingPrivateInboxTarget = null;
let privateInboxPollInterval = null;

export function clearPrivateInboxPoll() {
  if (privateInboxPollInterval) {
    window.clearInterval(privateInboxPollInterval);
    privateInboxPollInterval = null;
  }
}

export async function updateInboxUnreadBadges(customerSupabase, privateMessageRequest) {
  if (!customerSupabase) return;
  try {
    const data = await privateMessageRequest("/api/messages");
    const conversations = data.conversations || [];
    const totalUnread = conversations.reduce((sum, c) => sum + Number(c.unread_count || 0), 0);
    document.querySelectorAll('[data-tab="Inbox"], [data-drawer-item="Inbox"]').forEach(el => {
      let badge = el.querySelector(".nav-unread-badge");
      if (totalUnread > 0) {
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "nav-unread-badge";
          badge.style.cssText = "position:absolute;top:6px;right:18px;background:#ef4444;color:#fff;font-size:10px;font-weight:800;padding:2px 6px;border-radius:999px;line-height:1;";
          el.style.position = el.style.position || "relative";
          el.append(badge);
        }
        badge.textContent = totalUnread;
        badge.setAttribute("aria-label", totalUnread + " unread messages");
      } else {
        badge?.remove();
      }
    });
  } catch {}
}

export async function loadPrivateInbox(workspaceView, customerSupabase, privateMessageRequest, escapeDirectoryText, navigateTo) {
  clearPrivateInboxPoll();
  const root = workspaceView.querySelector("#privateInbox");
  if (!root) return;
  root.innerHTML = '<div class="private-inbox-layout"><aside class="private-conversation-list"><div class="skeleton-card" style="margin-bottom:10px;"></div><div class="skeleton-card"></div></aside><section class="private-chat-panel"><div class="skeleton-card"></div></section></div>';

  try {
    const data = await privateMessageRequest("/api/messages");
    const conversations = data.conversations || [];
    updateInboxUnreadBadges(customerSupabase, privateMessageRequest);

    const list = conversations.map(c => {
      const label = data.accountType === "merchant" ? (c.customer_label || "Customer") : (c.merchant?.name || "Service provider");
      const unread = Number(c.unread_count || 0);
      const isSelected = c.id === activePrivateConversation;
      const unreadText = unread ? ', ' + unread + ' unread message' + (unread > 1 ? 's' : '') : '';
      return '<button type="button" role="tab" aria-selected="' + (isSelected ? 'true' : 'false') + '" class="private-conversation ' + (isSelected ? 'active' : '') + '" data-private-conversation="' + escapeDirectoryText(c.id) + '" aria-label="Conversation with ' + escapeDirectoryText(label) + unreadText + '"><span><strong>' + escapeDirectoryText(label) + '</strong><small>' + (c.merchant?.public_id ? escapeDirectoryText(c.merchant.public_id) : "Private conversation") + '</small><small>' + escapeDirectoryText(c.last_message?.body || "Start a conversation") + '</small></span><span class="private-conversation-arrow" aria-hidden="true">›</span>' + (unread ? '<b>' + unread + '</b>' : '') + '</button>';
    }).join("");

    root.innerHTML = '<div class="private-inbox-layout"><aside class="private-conversation-list" role="tablist" aria-label="Conversations">'+(list||'<div class="workspace-empty">💬<strong>No conversations yet</strong><span>Open a merchant profile and tap Message merchant to start a private conversation.</span></div>')+'</aside><section class="private-chat-panel" id="privateChatPanel" role="region" aria-label="Chat thread"><div class="workspace-empty">Select a conversation to read messages.</div></section></div>';
    root.querySelectorAll("[data-private-conversation]").forEach(button=>button.addEventListener("click",()=>loadPrivateConversation(button.dataset.privateConversation, workspaceView, customerSupabase, privateMessageRequest, escapeDirectoryText)));

    if(pendingPrivateInboxTarget && data.accountType==="customer"){
      const target=pendingPrivateInboxTarget; pendingPrivateInboxTarget=null;
      await startPrivateConversation(target, workspaceView, customerSupabase, privateMessageRequest, escapeDirectoryText);
    } else if(activePrivateConversation && conversations.some(c=>c.id===activePrivateConversation)){
      await loadPrivateConversation(activePrivateConversation, workspaceView, customerSupabase, privateMessageRequest, escapeDirectoryText);
    }

    privateInboxPollInterval = window.setInterval(async () => {
      try {
        await privateMessageRequest("/api/messages");
        updateInboxUnreadBadges(customerSupabase, privateMessageRequest);
      } catch {}
    }, 15000);
  } catch(error) {
    root.innerHTML = '<div class="workspace-empty"><strong>Inbox unavailable</strong><span>'+escapeDirectoryText(error.message||"Could not connect to the messaging service.")+'</span><button type="button" data-inbox-retry style="margin-top:10px;padding:8px 14px;border:0;background:#078879;color:#fff;border-radius:8px;cursor:pointer;">Try again</button></div>';
    root.querySelector("[data-inbox-retry]")?.addEventListener("click", () => loadPrivateInbox(workspaceView, customerSupabase, privateMessageRequest, escapeDirectoryText, navigateTo));
  }
}

export async function startPrivateConversation(target, workspaceView, customerSupabase, privateMessageRequest, escapeDirectoryText) {
  const root=workspaceView.querySelector("#privateInbox");
  if(!root)return;
  root.querySelector("#privateChatPanel").innerHTML='<div class="workspace-empty">Opening private conversation…</div>';
  try {
    const result=await privateMessageRequest("/api/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({merchantId:target.merchantId,action:"start"})});
    activePrivateConversation=result.conversationId;
    await loadPrivateInbox(workspaceView, customerSupabase, privateMessageRequest, escapeDirectoryText);
    await loadPrivateConversation(activePrivateConversation, workspaceView, customerSupabase, privateMessageRequest, escapeDirectoryText);
  } catch(error) {
    root.querySelector("#privateChatPanel").innerHTML='<div class="workspace-empty"><strong>Could not start conversation</strong><span>'+escapeDirectoryText(error.message)+'</span></div>';
  }
}

export async function loadPrivateConversation(id, workspaceView, customerSupabase, privateMessageRequest, escapeDirectoryText) {
  activePrivateConversation=id;
  const root=workspaceView.querySelector("#privateInbox");
  const panel=root?.querySelector("#privateChatPanel");
  if(!panel)return;
  panel.innerHTML='<p class="merchant-ai-gallery-status">Loading messages…</p>';
  try {
    const data=await privateMessageRequest("/api/messages?conversationId="+encodeURIComponent(id));
    const { data: sessionData } = customerSupabase ? await customerSupabase.auth.getSession().catch(()=>({})) : {};
    const session=JSON.parse(localStorage.getItem("sb-auth-session")||"{}");
    const ownId=sessionData?.session?.user?.id||session.user?.id||"";
    const messages=(data.messages||[]).map(m=>'<div class="private-message '+(m.sender_id===ownId?'mine':'theirs')+'" role="article"><p>'+escapeDirectoryText(m.body)+'</p><small>'+new Date(m.created_at).toLocaleString()+'</small></div>').join("");
    panel.innerHTML='<div class="private-chat-heading"><button type="button" class="private-chat-back" aria-label="Back to conversations">‹</button><strong>Private conversation</strong></div><div class="private-message-thread" role="region" aria-label="Message history">'+(messages||'<div class="workspace-empty">No messages yet. Say hello!</div>')+'</div><form class="private-message-form" id="privateMessageForm"><textarea name="message" rows="2" maxlength="4000" required aria-label="Write a private message" placeholder="Write a private message… (Press Enter to send)"></textarea><button type="submit" aria-label="Send message">Send</button></form>';

    panel.querySelector(".private-chat-back")?.addEventListener("click",()=>{activePrivateConversation="";loadPrivateInbox(workspaceView, customerSupabase, privateMessageRequest, escapeDirectoryText);});

    const textarea = panel.querySelector("textarea[name='message']");
    textarea?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        panel.querySelector("#privateMessageForm")?.requestSubmit();
      }
    });

    panel.querySelector("#privateMessageForm")?.addEventListener("submit",async event=>{
      event.preventDefault();
      const form=event.currentTarget, field=form.elements.message, button=form.querySelector("button");
      const msgText = field.value.trim();
      if (!msgText) return;
      button.disabled=true;
      try{
        await privateMessageRequest("/api/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({conversationId:id,message:msgText})});
        await loadPrivateConversation(id, workspaceView, customerSupabase, privateMessageRequest, escapeDirectoryText);
      }catch(error){ button.disabled=false;}
    });
    const thread=panel.querySelector(".private-message-thread"); if(thread)thread.scrollTop=thread.scrollHeight;
    root.querySelectorAll(".private-conversation").forEach(button=>button.classList.toggle("active",button.dataset.privateConversation===id));
  }catch(error){panel.innerHTML='<div class="workspace-empty"><strong>Messages unavailable</strong><span>'+escapeDirectoryText(error.message)+'</span></div>';}
}

export function openPrivateInbox(target = null, navigateTo) {
  pendingPrivateInboxTarget = target;
  navigateTo("Inbox");
}
