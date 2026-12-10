import { getApp, getApps, initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  addDoc,
  collection,
  doc,
  getFirestore,
  onSnapshot,
  runTransaction,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const UPI_PAYEE_ID = "keshavmehta2020.1-2@okhdfcbank";
const UPI_PAYEE_NAME = "ApnaTehsil";
const GST_RATE = 0.18;

const DRIVE_WEBAPP_URL = "https://script.google.com/macros/s/AKfycbyDF6Nz3DWzrcz0DkXcVFw11kqSv3hGm2DBxAEaJUpaVmP5cfgTXtVkmSMWfXMPq_HSvg/exec";
const DRIVE_UPLOAD_SECRET = "ApnaTehsil2026SecureKey";

const app = getApps().length ? getApp() : initializeApp(window.APNA_FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

let livePricing = {
  deed_copy: { fee: 450, tat: "Est. 3–5 Working Days" },
  jamabandi: { fee: 150, tat: "Est. 1–3 Working Days" },
  mutation: { fee: 250, tat: "Est. 2–4 Working Days" },
  girdawari: { fee: 750, tat: "Est. 2–4 Working Days" },
  property_search: { fee: 2500, tat: "Est. 5–7 Working Days" },
  other_revenue: { fee: 500, tat: "Est. 1–2 Working Days" },
  fast_track: { fee: 499 }
};

function calculateFeeWithGst(baseFee) {
  const cleanBase = Math.max(0, Math.round(Number(baseFee) || 0));
  const gstAmount = Math.round(cleanBase * GST_RATE);
  const totalWithGst = cleanBase + gstAmount;
  return { baseFee: cleanBase, gstAmount, totalWithGst };
}

function buildUpiDeepLink(amount, refId) {
  const amtStr = Number(amount || 0).toFixed(2);
  const note = encodeURIComponent(`ApnaTehsil ${refId} Incl GST`);
  const pn = encodeURIComponent(UPI_PAYEE_NAME);
  return `upi://pay?pa=${encodeURIComponent(UPI_PAYEE_ID)}&pn=${pn}&am=${amtStr}&cu=INR&tn=${note}`;
}

function buildQrImageUrl(upiUri) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&data=${encodeURIComponent(upiUri)}`;
}

function applyPricingToUI() {
  Object.keys(livePricing).forEach((key) => {
    if (key === "fast_track") {
      const ftEl = document.getElementById("price-fast_track");
      if (ftEl) ftEl.textContent = `+ ₹${livePricing.fast_track.fee} (+ 18% GST)`;
      return;
    }
    const item = livePricing[key];
    const pEl = document.getElementById(`price-${key}`);
    const tEl = document.getElementById(`tat-${key}`);
    if (pEl) pEl.textContent = `Starting ₹${item.fee} (+ 18% GST)`;
    if (tEl && item.tat) tEl.textContent = item.tat;
  });
  updateFormFeeEstimate();
}

function updateFormFeeEstimate() {
  const srv = document.getElementById("serviceSelect")?.value;
  const proc = document.getElementById("processingSelect")?.value;
  const box = document.getElementById("liveFeeEstimate");
  if (!box) return;

  if (!srv || !livePricing[srv]) {
    box.style.display = "none";
    return;
  }

  const serviceBase = Number(livePricing[srv].fee) || 0;
  const fastFee = proc === "fast_track" ? Number(livePricing.fast_track?.fee) || 499 : 0;
  const { baseFee, gstAmount, totalWithGst } = calculateFeeWithGst(serviceBase + fastFee);

  box.style.display = "block";
  box.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
      <span>
        Service Charge: <strong>₹${baseFee}</strong>${fastFee > 0 ? ` (incl. ₹${fastFee} Fast Track)` : ""} + 18% GST: <strong>₹${gstAmount}</strong>
      </span>
      <span style="font-size:15px;">
        Payable Amount: <strong>₹${totalWithGst}</strong> (Incl. 18% GST)
      </span>
    </div>
  `;
}

onSnapshot(
  doc(db, "settings", "pricing"),
  (snap) => {
    if (snap.exists()) {
      livePricing = { ...livePricing, ...snap.data() };
    }
    applyPricingToUI();
  },
  () => applyPricingToUI()
);

document.getElementById("serviceSelect")?.addEventListener("change", updateFormFeeEstimate);
document.getElementById("processingSelect")?.addEventListener("change", updateFormFeeEstimate);

async function generateLogicalRequestId() {
  const year = new Date().getFullYear();
  const counterRef = doc(db, "counters", "requests");

  const nextSeq = await runTransaction(db, async (transaction) => {
    const snap = await transaction.get(counterRef);
    let seq = 1;
    if (snap.exists()) {
      seq = (Number(snap.data().lastSeq) || 0) + 1;
    }
    transaction.set(counterRef, { lastSeq: seq, updatedAt: serverTimestamp() }, { merge: true });
    return seq;
  });

  return `AT-${year}-${String(nextSeq).padStart(4, "0")}`;
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function uploadToGoogleDrive(file, prefixName, category) {
  const base64 = await fileToBase64(file);
  const response = await fetch(DRIVE_WEBAPP_URL, {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      secret: DRIVE_UPLOAD_SECRET,
      category,
      fileName: `${prefixName}_${file.name}`,
      mimeType: file.type || "application/octet-stream",
      base64
    })
  });
  const result = await response.json();
  if (!result.ok) {
    throw new Error(result.error || "Drive upload failed.");
  }
  return result;
}

function renderPaymentBox(container, refId, feeSummary, serviceLabel) {
  const { baseFee, gstAmount, totalWithGst } = feeSummary;
  const upiLink = buildUpiDeepLink(totalWithGst, refId);
  const qrUrl = buildQrImageUrl(upiLink);
  const shareablePayUrl = `${window.location.origin}/account.html?pay=${encodeURIComponent(refId)}`;

  container.className = "request-save-status show success";
  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:14px;">
      <div>
        <div style="font-size:15px;font-weight:800;color:#054f2e;">
          ✅ Request ${refId} Created (${serviceLabel})
        </div>
        <p style="margin:4px 0 0;font-size:13px;color:#1e4a34;font-weight:500;">
          Complete your payment of <strong>₹${totalWithGst}</strong> (₹${baseFee} + ₹${gstAmount} GST @ 18%) via UPI QR or UPI App to start Tehsil verification.
        </p>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:16px;align-items:center;background:#fff;padding:16px;border-radius:14px;border:1.5px solid #bfe0cc;">
        <div style="text-align:center;">
          <img src="${qrUrl}" alt="Scan UPI QR to Pay ₹${totalWithGst}" width="200" height="200" style="border-radius:12px;border:1px solid #d5e6dc;padding:6px;background:#fff;">
          <div style="margin-top:6px;font-size:11px;font-weight:700;color:#3d5c4b;">
            Scan with GPay / PhonePe / Paytm / BHIM
          </div>
          <div style="font-family:monospace;font-size:11px;color:#087443;font-weight:800;margin-top:2px;">
            UPI ID: ${UPI_PAYEE_ID}
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:12px;">
          <div style="padding:12px 14px;border-radius:10px;background:#f2faf4;border:1px solid #cde4d5;">
            <span style="font-size:11.5px;color:#4a6757;display:block;font-weight:700;">Payable Amount (Incl. 18% GST)</span>
            <strong style="font-size:26px;color:#087443;">₹${totalWithGst}</strong>
            <span style="font-size:11.5px;color:#3f5e4d;display:block;margin-top:3px;">
              Base Charge: ₹${baseFee} + 18% GST: ₹${gstAmount}
            </span>
            <span style="font-size:11px;color:#5c7065;display:block;margin-top:2px;">Ref: ${refId}</span>
          </div>

          <a href="${upiLink}" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;background:#087443;color:#fff;padding:12px 14px;border-radius:10px;text-decoration:none;font-size:13.5px;font-weight:800;">
            📲 Pay ₹${totalWithGst} via UPI App
          </a>

          <button type="button" id="copyPayLinkBtn" style="border:1px solid #087443;background:#fff;color:#087443;padding:10px 12px;border-radius:10px;font-size:12.5px;font-weight:800;cursor:pointer;">
            🔗 Copy Payment Link (${refId})
          </button>
        </div>
      </div>

      <div style="font-size:12.5px;color:#1e4a34;">
        You can also pay or track status anytime inside <a href="account.html?pay=${encodeURIComponent(refId)}" style="color:#087443;font-weight:800;">My Requests</a>.
      </div>
    </div>
  `;

  document.getElementById("copyPayLinkBtn")?.addEventListener("click", async (e) => {
    try {
      await navigator.clipboard.writeText(shareablePayUrl);
      e.target.textContent = "✓ Payment Link Copied!";
      setTimeout(() => {
        e.target.textContent = `🔗 Copy Payment Link (${refId})`;
      }, 2500);
    } catch {
      window.prompt("Copy this payment link:", shareablePayUrl);
    }
  });
}

const form = document.getElementById("requestForm");
const button = document.getElementById("requestSubmitBtn");
const statusBox = document.getElementById("requestSaveStatus");

if (form && button && statusBox) {
  const setStatus = (message, kind = "info") => {
    statusBox.textContent = message;
    statusBox.className = `request-save-status show ${kind}`;
    statusBox.setAttribute("role", kind === "error" ? "alert" : "status");
  };

  onAuthStateChanged(auth, (user) => {
    if (!user) {
      button.textContent = "Sign In to Submit Request";
      button.dataset.requiresAuth = "true";
    } else {
      button.textContent = "Submit & Proceed for Payment →";
      button.dataset.requiresAuth = "false";
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const currentUser = auth.currentUser;
    if (!currentUser || button.dataset.requiresAuth === "true") {
      setStatus("Please sign in to your ApnaTehsil account before submitting a request.", "error");
      setTimeout(() => {
        window.location.href = "account.html";
      }, 1500);
      return;
    }

    const consentCheckbox = document.getElementById("authorizationConsent");
    if (consentCheckbox && !consentCheckbox.checked) {
      setStatus("Please tick the authorization checkbox confirming ApnaTehsil can collect documents on your behalf.", "error");
      consentCheckbox.focus();
      return;
    }

    if (!form.reportValidity()) return;

    const originalLabel = "Submit & Proceed for Payment →";
    button.disabled = true;
    button.textContent = "Submitting…";
    setStatus("Generating Request ID…");

    try {
      const data = new FormData(form);
      const serviceSelect = document.getElementById("serviceSelect");
      const processingSelect = document.getElementById("processingSelect");
      const districtSelect = document.getElementById("districtSelect");
      const tehsilSelect = document.getElementById("tehsilSelect");
      const subTehsilSelect = document.getElementById("subTehsilSelect");

      const serviceNames = {
        jamabandi: "Jamabandi / Fard",
        mutation: "Mutation / Intkal",
        deed_copy: "Certified Deed Copy",
        girdawari: "Khasra Girdawari Record",
        property_search: "13-Year Title Chain Package",
        other_revenue: "Rent Agreement / Other Revenue Service"
      };
      const processingNames = {
        regular: "Regular Assistance",
        fast_track: "Fast Track"
      };

      const srvVal = serviceSelect?.value || "";
      const procVal = processingSelect?.value || "regular";
      const rawBaseFee =
        (Number(livePricing[srvVal]?.fee) || 0) +
        (procVal === "fast_track" ? Number(livePricing.fast_track?.fee) || 499 : 0);
      const feeSummary = calculateFeeWithGst(rawBaseFee);

      const logicalRequestId = await generateLogicalRequestId();

      let customerFileUrl = "";
      let customerFileName = "";
      const selectedFile = document.getElementById("customerFileInput")?.files?.[0];
      if (selectedFile) {
        if (selectedFile.size > 8 * 1024 * 1024) {
          throw new Error("Please select a supporting file smaller than 8 MB.");
        }
        setStatus("Uploading your supporting document to Google Drive…");
        const uploaded = await uploadToGoogleDrive(selectedFile, logicalRequestId, "customer");
        customerFileUrl = uploaded.viewUrl;
        customerFileName = selectedFile.name;
      }

      setStatus("Saving your request & generating UPI QR payment…");

      const requestData = {
        requestId: logicalRequestId,
        userId: currentUser.uid,
        userEmail: currentUser.email || "",
        service: srvVal,
        serviceName: serviceNames[srvVal] || srvVal,
        processing: procVal,
        processingName: processingNames[procVal] || procVal,
        district: districtSelect?.value || "",
        tehsil: tehsilSelect?.value || "",
        subTehsil: subTehsilSelect?.value || "",
        village: String(data.get("village") || "").trim(),
        owner: String(data.get("owner") || "").trim(),
        record: String(data.get("record") || "").trim(),
        customer: String(data.get("customer") || "").trim(),
        mobile: String(data.get("mobile") || "").trim(),
        purpose: String(data.get("purpose") || "").trim(),
        loanType: String(data.get("loanType") || "").trim(),
        bank: String(data.get("bank") || "").trim(),
        branch: String(data.get("branch") || "").trim(),
        additionalInfo: String(data.get("additionalInfo") || "").trim(),
        customerFileUrl,
        customerFileName,
        authorizationConsent: true,
        consentVersion: "v1.0",
        consentAt: serverTimestamp(),
        status: "Submitted",
        assignedToUid: "",
        assignedToName: "Unassigned",
        assignedToPhone: "",
        dueDate: "",
        govtFee: 0,
        baseServiceFee: feeSummary.baseFee,
        gstRate: 18,
        gstAmount: feeSummary.gstAmount,
        serviceFee: feeSummary.totalWithGst,
        paymentStatus: "Unpaid",
        customerRemark: "",
        internalNotes: "",
        documentLink: "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      await addDoc(collection(db, "requests"), requestData);

      form.reset();
      if (districtSelect) {
        districtSelect.dispatchEvent(new Event("change", { bubbles: true }));
      }
      updateFormFeeEstimate();

      renderPaymentBox(
        statusBox,
        logicalRequestId,
        feeSummary,
        serviceNames[srvVal] || srvVal
      );
      statusBox.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (error) {
      console.error("ApnaTehsil request submission error:", error);
      setStatus(`Request was not saved: ${error?.message || "Unknown error"}. Please try again.`, "error");
    } finally {
      button.disabled = false;
      button.textContent = originalLabel;
    }
  });
}
