/* Service Buddy AI Assistant — offline keyword FAQ; no API, backend, or database. */
(() => {
  "use strict";
  if (window.__sbaiFaqAssistantLoaded) return;
  window.__sbaiFaqAssistantLoaded = true;

  const faq = [
    {keys:["is service buddy free","free to use","free app","customer free","browse free","platform fee","charge customer","customer fee"],answer:"Yes. Customers can browse Service Buddy AI, explore merchant profiles, and view public galleries for free. Service Buddy AI does not charge customers a marketplace browsing fee."},
    {keys:["how much does a service cost","service price","service fee","price of service","how much for","quotation","quote","estimate","cost of a service"],answer:"Each merchant sets their own service prices. Please open the merchant profile and contact the provider to request a quotation and confirm the final price directly with them. Service Buddy AI does not set the merchant's service price."},
    {keys:["does service buddy collect","pay service buddy","payment to platform","platform charge"],answer:"Service Buddy AI does not charge customers a platform browsing fee. The customer and merchant agree on the actual service price directly. Optional merchant account upgrades are separate."},
    {keys:["how do i find","find a provider","find merchant","search service","look for a","available services","service categories"],answer:"Choose a service category on the marketplace, browse the available providers, and open a merchant profile to see its services, details, and public portfolio."},
    {keys:["how do i book","booking","book a service","make a reservation","schedule a service"],answer:"Open the merchant profile, choose the service you need, and follow the booking steps shown on the website. You may be asked to sign in as a customer before completing a booking. This chat cannot create a booking for you."},
    {keys:["contact merchant","call merchant","message merchant","phone number","contact provider"],answer:"Open the merchant's profile and use the contact options displayed there. Some protected contact or booking actions may require customer login. This chatbot cannot place calls or send messages."},
    {keys:["what services","services available","carpentry","plumbing","electrician","aircon","cleaning","barber"],answer:"Service Buddy AI includes categories such as carpentry, plumbing, electrical work, cleaning, air-conditioning, appliance repair, beauty services, and more. Browse the category list to see current providers."},
    {keys:["gallery","portfolio","work samples","photos of work","see merchant work"],answer:"Yes. Open a merchant profile to view its public gallery or portfolio, when the merchant has published one."},
    {keys:["warranty","guarantee","workmanship","defect","after service"],answer:"Warranty terms, workmanship guarantees, and service agreements are set by each merchant. Please confirm the coverage and duration directly with the merchant, preferably in writing, before accepting the work."},
    {keys:["need account to browse","browse without account","guest browse","guest access","without login"],answer:"Guests can browse public marketplace content and view available merchant information. Sign-in is required for protected customer actions such as booking."},
    {keys:["become a merchant","merchant signup","merchant sign up","register as merchant","join as provider","be a provider"],answer:"To join as a merchant, choose the merchant sign-up option from the website menu and complete the registration steps. Follow the sign-in method and requirements shown during signup."},
    {keys:["merchant registration fee","cost to register","signup fee","sign up fee","merchant signup free","registration free"],answer:"Please check the current merchant registration terms shown during signup. This assistant does not assume a registration fee; rely on the actual terms displayed by the website."},
    {keys:["merchant profile","edit profile","business profile","profile picture","upload profile","change photo"],answer:"Sign in to your merchant account, open the merchant dashboard, and use the profile editing option to update your business details and profile image."},
    {keys:["add service","edit service","my services","service listing","publish service"],answer:"In your merchant dashboard, open Services to add or update the services you offer. Keep descriptions and prices accurate so customers know what you provide."},
    {keys:["set my price","own price","merchant pricing","change price","service prices"],answer:"Yes. Merchants set their own service prices and provide quotations to customers. Clearly explain the scope of work and any additional charges before confirming a job."},
    {keys:["receive booking","get customers","more customers","how bookings reach","get booking"],answer:"Complete your merchant profile, publish the services you offer, and keep your public information up to date. Customers can discover providers through marketplace categories."},
    {keys:["manage gallery","upload gallery","public gallery","publish poster","move to public","ai gallery","portfolio image"],answer:"Use the gallery tools in your merchant dashboard to manage your promotional images. Only publish images you want customers to see in your public gallery."},
    {keys:["ai marketing","make poster","generate poster","video ad","create video","marketing feature"],answer:"AI Marketing helps merchants create promotional content such as posters and videos. Availability and usage may depend on the account plan and current platform features."},
    {keys:["upgrade","upgrade plan","subscription","merchant plan","premium","membership"],answer:"Merchant upgrades are separate from customer service charges. Open the merchant Upgrade or Plans section to review the available plans, included features, and current prices before purchasing."},
    {keys:["how much upgrade","upgrade price","upgrade cost","subscription price","plan price","how much is premium"],answer:"Merchant upgrade prices depend on the plans currently offered. Please check the actual Upgrade or Plans page for the current price. I won't guess or invent a subscription amount."},
    {keys:["why upgrade","benefit of upgrade","upgrade benefits","what do i get"],answer:"An upgrade may provide additional merchant features or promotional capabilities, depending on the plan. Compare the features and price shown on the Upgrade page before deciding."},
    {keys:["cancel upgrade","cancel subscription","manage subscription","refund upgrade"],answer:"Check your merchant account's Upgrade or Subscription section for available management options. If no option is displayed, use the support/contact option on the website."},
    {keys:["cannot login","can't login","login problem","merchant dashboard access","forgot password","sign in problem"],answer:"Make sure you are signing in with the correct account type and the sign-in method used when registering. If the problem continues, use the website's available account support option."},
    {keys:["cannot see merchant","no provider","service not showing","missing service","not available"],answer:"The merchant or service may not be published, may be inactive, or may not currently match your category. Try another category or check again later."},
    {keys:["kap carpentry","kap carpenter","carpentry"],answer:"For carpentry work, browse the Carpenter category and review the provider's profile, services, and public portfolio. The merchant sets the service price, so request a quotation directly before confirming work."}
  ];

  const quickReplies = [
    "I'm a customer", "I want to become a merchant", "How much does a service cost?",
    "How do I book?", "What services are available?", "Merchant upgrade plans",
    "How do I add my services?", "How do I manage my gallery?"
  ];

  function normalize(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  }
  function answerQuestion(question) {
    const q = normalize(question);
    if (!q) return "Please type a question or choose one of the quick replies.";
    let best = null, bestScore = 0;
    for (const item of faq) {
      let score = 0;
      for (const keyword of item.keys) {
        const key = normalize(keyword);
        if (q.includes(key)) score = Math.max(score, key.split(" ").length + 1);
        else if (key.split(" ").length === 1 && q.split(" ").includes(key)) score = Math.max(score, 1);
      }
      if (score > bestScore) { best = item; bestScore = score; }
    }
    if (best) return best.answer;
    if (/\b(price|cost|how much|fee)\b/.test(q)) return "If you mean a service price, each merchant sets their own price and quotation. If you mean a merchant upgrade, check the current price on the Upgrade or Plans page.";
    if (/\b(merchant|provider|sign up|signup|register)\b/.test(q)) return "Are you asking how to become a merchant, edit your merchant profile, add services, or upgrade your merchant account? Choose a quick reply or ask a more specific question.";
    return "Sorry, I couldn't match that question to my FAQ yet. You can ask about customer services, service prices, booking, merchant registration, profiles, galleries, or upgrade plans. For account-specific help, please use the support/contact option available on the website.";
  }

  function init() {
    if (!document.body || document.getElementById("sbai-chat-launcher")) return;
    const launcher = document.createElement("button");
    launcher.id = "sbai-chat-launcher";
    launcher.type = "button";
    launcher.setAttribute("aria-label", "Open Service Buddy AI Assistant");
    launcher.setAttribute("aria-expanded", "false");
    launcher.innerHTML = '<img src="https://raw.githubusercontent.com/Smile-Wifi/OrangeTech-PlayStore/refs/heads/main/chatbot.png" alt="" draggable="false">';

    // Mobile starts above the bottom navigation; dragging snaps the launcher to the nearest side.
    const mobileLauncher = () => window.matchMedia("(max-width: 480px)").matches;
    if (mobileLauncher()) {
      launcher.style.left = "auto";
      launcher.style.top = "auto";
      launcher.style.right = "max(14px, env(safe-area-inset-right))";
      launcher.style.bottom = "calc(71px + env(safe-area-inset-bottom) + 14px)";
      launcher.style.transform = "none";
    }
    let dragStart = null;
    let dragged = false;
    let suppressNextClick = false;
    let nudgeTimer = null;
    let nudgeEndTimer = null;
    function stopNudge() {
      if (nudgeTimer) window.clearTimeout(nudgeTimer);
      if (nudgeEndTimer) window.clearTimeout(nudgeEndTimer);
      nudgeTimer = null;
      nudgeEndTimer = null;
      launcher.classList.remove("sbai-chat-wiggle");
    }
    function triggerNudge() {
      if (panel.classList.contains("is-open") || !launcher.isConnected) return;
      launcher.classList.add("sbai-chat-wiggle");
      nudgeEndTimer = window.setTimeout(() => launcher.classList.remove("sbai-chat-wiggle"), 750);
      nudgeTimer = window.setTimeout(triggerNudge, 10000);
    }
    function scheduleNudge() {
      stopNudge();
      if (panel.classList.contains("is-open")) return;
      nudgeTimer = window.setTimeout(triggerNudge, 10000);
    }
    launcher.addEventListener("pointerdown", (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      scheduleNudge();\n      dragStart = { x: event.clientX, y: event.clientY, left: launcher.getBoundingClientRect().left + launcher.offsetWidth / 2, top: launcher.getBoundingClientRect().top + launcher.offsetHeight / 2 };
      dragged = false;
      launcher.setPointerCapture?.(event.pointerId);
    });
    launcher.addEventListener("pointermove", (event) => {
      if (!dragStart) return;
      const dx = event.clientX - dragStart.x;
      const dy = event.clientY - dragStart.y;
      if (!dragged && Math.hypot(dx, dy) < 7) return;
      dragged = true;
      const halfW = launcher.offsetWidth / 2;
      const halfH = launcher.offsetHeight / 2;
      const x = Math.max(halfW + 8, Math.min(window.innerWidth - halfW - 8, dragStart.left + dx));
      const bottomClearance = mobileLauncher() ? 85 + (window.innerHeight - document.documentElement.clientHeight) : halfH + 8;
      const y = Math.max(halfH + 8, Math.min(window.innerHeight - bottomClearance - halfH, dragStart.top + dy));
      launcher.style.left = x + "px";
      launcher.style.top = y + "px";
      launcher.style.right = "auto";
      launcher.style.bottom = "auto";
      launcher.style.transform = "translate(-50%, -50%)";
    });
    function finishLauncherDrag() {
      if (!dragStart) return;
      if (dragged) {
        suppressNextClick = true;
        const rect = launcher.getBoundingClientRect();
        const snapLeft = rect.left + rect.width / 2 < window.innerWidth / 2;
        const centerY = rect.top + rect.height / 2;
        launcher.style.left = snapLeft ? "12px" : (window.innerWidth - 12) + "px";
        launcher.style.top = centerY + "px";
        launcher.style.right = "auto";
        launcher.style.bottom = "auto";
        launcher.style.transform = snapLeft ? "translate(0, -50%)" : "translate(-100%, -50%)";
      }
      dragStart = null;
    }
    launcher.addEventListener("pointerup", finishLauncherDrag);
    launcher.addEventListener("pointercancel", finishLauncherDrag);

    const panel = document.createElement("section");
    panel.id = "sbai-chat-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Service Buddy AI Assistant");
    panel.setAttribute("aria-modal", "false");
    panel.innerHTML = '<header id="sbai-chat-header"><div id="sbai-chat-avatar" aria-hidden="true"><img src="https://raw.githubusercontent.com/Smile-Wifi/OrangeTech-PlayStore/refs/heads/main/chatbot.png" alt=""></div><div id="sbai-chat-heading"><strong>Service Buddy AI Assistant</strong><span>Customer & merchant help · FAQ chatbot</span></div><button id="sbai-chat-close" type="button" aria-label="Close chat">×</button></header><div id="sbai-chat-messages" aria-live="polite" aria-relevant="additions"></div><div id="sbai-chat-quick-replies" aria-label="Suggested questions"></div><form id="sbai-chat-form"><input id="sbai-chat-input" type="text" maxlength="400" placeholder="Type your question..." autocomplete="off" aria-label="Your question"><button id="sbai-chat-send" type="submit" aria-label="Send message">➤</button></form><div id="sbai-chat-note">Instant FAQ answers · No AI API · No chat history saved</div>';

    document.body.append(launcher, panel);
    const messages = panel.querySelector("#sbai-chat-messages");
    const quick = panel.querySelector("#sbai-chat-quick-replies");
    const form = panel.querySelector("#sbai-chat-form");
    const input = panel.querySelector("#sbai-chat-input");

    function addMessage(text, who) {
      const bubble = document.createElement("div");
      bubble.className = "sbai-chat-message " + who;
      bubble.textContent = text;
      messages.appendChild(bubble);
      messages.scrollTop = messages.scrollHeight;
    }
    function sendQuestion(text) {
      const question = String(text || "").trim();
      if (!question) return;
      addMessage(question, "user");
      addMessage(answerQuestion(question), "bot");
      input.value = "";
      input.focus();
    }
    function renderQuickReplies() {
      quickReplies.forEach((label) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "sbai-chat-quick";
        button.textContent = label;
        button.addEventListener("click", () => sendQuestion(label));
        quick.appendChild(button);
      });
    }
    function openChat() {
      stopNudge();\n      panel.classList.add("is-open");
      launcher.setAttribute("aria-expanded", "true");
      launcher.style.visibility = "hidden";
      launcher.style.pointerEvents = "none";
      input.focus();
    }
    function closeChat() {
      panel.classList.remove("is-open");
      launcher.setAttribute("aria-expanded", "false");
      launcher.style.visibility = "visible";
      launcher.style.pointerEvents = "auto";
      launcher.focus();
    }

    launcher.addEventListener("click", (event) => {
      if (suppressNextClick) { suppressNextClick = false; event.preventDefault(); return; }
      openChat();
    });
    panel.querySelector("#sbai-chat-close").addEventListener("click", closeChat);
    form.addEventListener("submit", (event) => { event.preventDefault(); sendQuestion(input.value); });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape" && panel.classList.contains("is-open")) closeChat(); });

    addMessage("Hello! Welcome to Service Buddy AI. I can help with finding services, service prices, bookings, merchant signup, merchant profiles, galleries, and merchant upgrades. What would you like to know?", "bot");
    renderQuickReplies();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
