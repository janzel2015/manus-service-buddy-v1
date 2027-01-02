/* AI Search responsive sizing.
   Keep the modal controlled by #aiSearchOverlay[hidden]; never move it or force display. */
(function () {
  const styleId = "ai-search-responsive-fix";
  if (document.getElementById(styleId)) return;
  const style = document.createElement("style");
  style.id = styleId;
  style.textContent = `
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
})();
