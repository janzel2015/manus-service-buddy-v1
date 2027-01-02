/* Keep AI Search as the only visible overlay while it is open. */
(function () {
  const styleId = "ai-search-responsive-fix";
  function install() {
    if (!document.getElementById(styleId)) {
      const style = document.createElement("style");
      style.id = styleId;
      style.textContent = `
        #aiSearchOverlay[hidden] { display: none !important; }
        #aiSearchOverlay:not([hidden]) { display: flex !important; }
        #aiSearchOverlay:not([hidden]) .ai-search-card {
          width: min(430px, 100%);
          max-width: 430px;
          max-height: min(92vh, 760px);
          overflow-y: auto;
        }
        /* The right-side Service Buddy AI FAQ chat is a separate widget.
           Hide it while the AI Search dialog is active to avoid two popups. */
        body:has(#aiSearchOverlay:not([hidden])) #sbai-chat-panel,
        body:has(#aiSearchOverlay:not([hidden])) #sbai-chat-launcher {
          display: none !important;
          visibility: hidden !important;
          pointer-events: none !important;
        }
        @media (max-width: 480px) {
          #aiSearchOverlay:not([hidden]) .ai-search-card {
            width: min(430px, 100%);
            max-height: calc(100dvh - 20px);
          }
        }
      `;
      document.head.appendChild(style);
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", install, { once: true });
  } else install();
})();
