/* Onboarding module: multi-step merchant signup and verification wizard */

export function openMerchantOnboardingWizard(categories, escapeDirectoryText, showToast, navigateTo, renderMerchantDashboard) {
  document.querySelector("#merchantOnboardingModal")?.remove();
  const overlay = document.createElement("div");
  overlay.id = "merchantOnboardingModal";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Merchant Onboarding Wizard");
  overlay.style.cssText = "position:fixed;inset:0;z-index:11500;display:grid;place-items:center;padding:16px;background:rgba(5,9,24,.78);backdrop-filter:blur(6px);";

  let currentStep = 1;
  const data = { name: "", category: "Carpentry", city: "", province: "", phone: "", email: "", service: "", price: "" };

  const renderStep = () => {
    let stepContent = "";
    if (currentStep === 1) {
      stepContent = '<h2 style="margin:0 0 6px;font-size:20px;color:#10204a;">Step 1: Business Details</h2><p style="margin:0 0 16px;color:#64748b;font-size:13px;">Enter your business information to set up your merchant profile.</p>' +
        '<div style="display:grid;gap:10px;">' +
        '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#334155;">Business Name<input type="text" id="obName" value="' + escapeDirectoryText(data.name) + '" placeholder="e.g. Pro Carpentry & Repairs" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;"></label>' +
        '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#334155;">Service Category<select id="obCategory" aria-label="Service Category" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;background:#fff;">' + categories.map(c => '<option value="' + escapeDirectoryText(c[0]) + '" ' + (data.category === c[0] ? 'selected' : '') + '>' + escapeDirectoryText(c[0]) + '</option>').join("") + '</select></label>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
        '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#334155;">City<input type="text" id="obCity" value="' + escapeDirectoryText(data.city) + '" placeholder="e.g. Quezon City" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;"></label>' +
        '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#334155;">Province<input type="text" id="obProvince" value="' + escapeDirectoryText(data.province) + '" placeholder="e.g. Metro Manila" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;"></label>' +
        '</div>' +
        '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#334155;">Mobile Phone<input type="tel" id="obPhone" value="' + escapeDirectoryText(data.phone) + '" placeholder="09XX XXX XXXX" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;"></label>' +
        '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#334155;">Email Address<input type="email" id="obEmail" value="' + escapeDirectoryText(data.email) + '" placeholder="you@example.com" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;"></label>' +
        '</div>';
    } else if (currentStep === 2) {
      stepContent = '<h2 style="margin:0 0 6px;font-size:20px;color:#10204a;">Step 2: Core Services & Pricing</h2><p style="margin:0 0 16px;color:#64748b;font-size:13px;">List your primary service and estimated starting price.</p>' +
        '<div style="display:grid;gap:10px;">' +
        '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#334155;">Service Name<input type="text" id="obService" value="' + escapeDirectoryText(data.service) + '" placeholder="e.g. Custom Cabinet Installation" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;"></label>' +
        '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#334155;">Starting Price (PHP)<input type="number" id="obPrice" value="' + escapeDirectoryText(data.price) + '" placeholder="e.g. 1500" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;"></label>' +
        '</div>';
    } else if (currentStep === 3) {
      stepContent = '<h2 style="margin:0 0 6px;font-size:20px;color:#10204a;">Step 3: Verification & Safety</h2><p style="margin:0 0 16px;color:#64748b;font-size:13px;">Verify your business identity to unlock the Verified Pro badge and customer trust.</p>' +
        '<div style="background:#f1f5f9;padding:14px;border-radius:12px;font-size:13px;color:#334155;display:grid;gap:8px;">' +
        '<strong>✓ Instant Digital Verification</strong>' +
        '<span>By completing onboarding, you agree to Service Buddy merchant guidelines and safe local service standards. Verified merchants receive priority placement in AI search results.</span>' +
        '</div>';
    } else {
      stepContent = '<div style="text-align:center;padding:12px 0;">' +
        '<div style="font-size:48px;margin-bottom:10px;">🎉</div>' +
        '<h2 style="margin:0 0 6px;font-size:22px;color:#10204a;">Welcome to Service Buddy!</h2>' +
        '<p style="margin:0 0 20px;color:#64748b;font-size:14px;">Your merchant profile has been successfully set up and verified.</p>' +
        '<button type="button" id="obFinishBtn" style="width:100%;padding:14px;border:0;border-radius:12px;background:linear-gradient(90deg,#ff7a00,#ff4d00);color:#fff;font-size:16px;font-weight:800;cursor:pointer;">Open Merchant Dashboard</button>' +
        '</div>';
    }

    overlay.querySelector("#obBody").innerHTML = stepContent;
    overlay.querySelector("#obProgress").style.width = (currentStep * 25) + "%";
    overlay.querySelector("#obStepIndicator").textContent = "Step " + Math.min(4, currentStep) + " of 4";
    const prevBtn = overlay.querySelector("#obPrev");
    const nextBtn = overlay.querySelector("#obNext");
    if (prevBtn) prevBtn.style.visibility = currentStep === 1 || currentStep === 4 ? "hidden" : "visible";
    if (nextBtn) nextBtn.textContent = currentStep === 3 ? "Complete Signup" : "Next";
    if (currentStep === 4 && nextBtn) nextBtn.style.display = "none";
  };

  overlay.innerHTML = '<section role="dialog" aria-modal="true" style="width:min(100%,460px);background:#fff;border-radius:24px;padding:24px;box-shadow:0 24px 60px rgba(0,0,0,.35);position:relative;">' +
    '<button type="button" id="obClose" aria-label="Close onboarding" style="position:absolute;top:16px;right:16px;border:0;background:#f1f5f9;width:36px;height:36px;border-radius:50%;font-size:20px;cursor:pointer;">×</button>' +
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;"><span id="obStepIndicator" style="font-size:12px;font-weight:700;color:#078879;">Step 1 of 4</span><button type="button" id="obPrev" aria-label="Previous step" style="border:0;background:transparent;font-size:13px;font-weight:700;color:#64748b;cursor:pointer;visibility:hidden;">Back</button></div>' +
    '<div style="height:6px;background:#e2e8f3;border-radius:999px;overflow:hidden;margin-bottom:18px;"><div id="obProgress" style="height:100%;width:25%;background:linear-gradient(90deg,#078879,#0b9c8d);transition:width .2s ease;"></div></div>' +
    '<div id="obBody"></div>' +
    '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:20px;"><button type="button" id="obNext" style="padding:12px 22px;border:0;border-radius:12px;background:linear-gradient(90deg,#078879,#0b9c8d);color:#fff;font-size:14px;font-weight:700;cursor:pointer;">Next</button></div>' +
    '</section>';

  document.body.append(overlay);
  renderStep();

  overlay.querySelector("#obClose").onclick = () => overlay.remove();
  overlay.querySelector("#obPrev").onclick = () => { if (currentStep > 1) { currentStep--; renderStep(); } };
  overlay.querySelector("#obNext").onclick = () => {
    if (currentStep === 1) {
      const name = overlay.querySelector("#obName")?.value.trim();
      const city = overlay.querySelector("#obCity")?.value.trim();
      const phone = overlay.querySelector("#obPhone")?.value.trim();
      const email = overlay.querySelector("#obEmail")?.value.trim();
      if (!name || !city || !phone || !email) { showToast("Please fill in all required business details."); return; }
      data.name = name; data.category = overlay.querySelector("#obCategory")?.value || "Carpentry";
      data.city = city; data.province = overlay.querySelector("#obProvince")?.value || "";
      data.phone = phone; data.email = email;
    } else if (currentStep === 2) {
      data.service = overlay.querySelector("#obService")?.value.trim() || "General Service";
      data.price = overlay.querySelector("#obPrice")?.value.trim() || "";
    }
    currentStep++;
    if (currentStep === 4) {
      localStorage.setItem("sb-profile-name", data.name);
      localStorage.setItem("sb-profile-phone", data.phone);
      localStorage.setItem("sb-profile-email", data.email);
      localStorage.setItem("sb-merchant-verified", "true");
      if (data.service) {
        localStorage.setItem("sb-merchant-services", JSON.stringify([{ name: data.service, price: data.price ? Number(data.price) : null }]));
      }
    }
    renderStep();
    const finishBtn = overlay.querySelector("#obFinishBtn");
    if (finishBtn) {
      finishBtn.onclick = () => {
        overlay.remove();
        renderMerchantDashboard();
        showToast("Merchant onboarding complete! Welcome to your dashboard.");
      };
    }
  };
  overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
}
