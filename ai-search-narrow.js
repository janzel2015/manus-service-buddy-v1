/* Keep exactly one AI Search dialog. Remove orphan cards left by older
   responsive scripts and preserve the native overlay's hidden state. */
(function () {
  function cleanAiSearchDuplicates() {
    const overlays = document.querySelectorAll("#aiSearchOverlay");
    overlays.forEach((overlay, index) => {
      if (index > 0) {
        overlay.remove();
        return;
      }
      const cards = overlay.querySelectorAll(".ai-search-card");
      cards.forEach((card, cardIndex) => {
        if (cardIndex > 0) card.remove();
      });
    });

    const overlay = document.querySelector("#aiSearchOverlay");
    if (!overlay) return;
    document.querySelectorAll("body > .ai-search-card, body > #aiSearchOverlay .ai-search-card").forEach(card => {
      if (!overlay.contains(card)) card.remove();
    });
  }

  function installSizing() {
    if (document.getElementById("ai-search-responsive-fix")) return;
    const style = document.createElement("style");
    style.id = "ai-search-responsive-fix";
    style.textContent = `
      #aiSearchOverlay:not([hidden]) {
        display: flex;
      }
      #aiSearchOverlay[hidden] {
        display: none !important;
      }
      #aiSearchOverlay:not([hidden]) .ai-search-card {
        width: min(430px, 100%);
        max-width: 430px;
        max-height: min(92vh, 760px);
        overflow-y: auto;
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

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      cleanAiSearchDuplicates();
      installSizing();
    }, { once: true });
  } else {
    cleanAiSearchDuplicates();
    installSizing();
  }
  const observer = new MutationObserver(cleanAiSearchDuplicates);
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
