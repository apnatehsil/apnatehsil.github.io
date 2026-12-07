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

const DRIVE_WEBAPP_URL = "https://script.google.com/macros/s/AKfycbyDF6Nz3DWzrcz0DkXcVFw11kqSv3hGm2DBxAEaJUpaVmP5cfgTXtVkmSMWfXMPq_HSvg/exec";
const DRIVE_UPLOAD_SECRET = "ApnaTehsil2026SecureKey";

const app = getApps().length ? getApp() : initializeApp(window.APNA_FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

let livePricing = {
  deed_copy: { fee: 499, govtNote: "Govt Fee", tat: "Est. 3–5 Working Days" },
  jamabandi: { fee: 299, govtNote: "Govt Fee", tat: "Est. 1–3 Working Days" },
  mutation: { fee: 349, govtNote: "Govt Fee", tat: "Est. 2–4 Working Days" },
  girdawari: { fee: 299, govtNote: "Govt Fee", tat: "Est. 2–4 Working Days" },
  property_search: { fee: 1499, govtNote: "Govt Fee", tat: "Est. 5–7 Working Days" },
  other_revenue: { fee: 399, govtNote: "Stamp Duty", tat: "Est. 1–2 Working Days" },
  fast_track: { fee: 499 }
};

function applyPricingToUI() {
  Object.keys(livePricing).forEach((key) => {
    if (key === "fast_track") {
      const ftEl = document.getElementById("price-fast_track");
      if (ftEl) ftEl.textContent = `+ ₹${livePricing.fast_track.fee}`;
      return;
    }
    const item = livePricing[key];
    const pEl = document.getElementById(`price-${key}`);
    const tEl = document.getElementById(`tat-${key}`);
    if (pEl) pEl.textContent = `Starting ₹${item.fee} + ${item.govtNote || "Govt Fee"}`;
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

  const baseFee = Number(livePricing[srv].fee) || 0;
  const fastFee = proc === "fast_track" ? Number(livePricing.fast_track?.fee) || 499 : 0;
  const totalEst = baseFee + fastFee;

  box.style.display = "block";
  box.innerHTML = `Estimated ApnaTehsil Facilitation Charge: <strong>₹${totalEst}</strong>${
    fastFee > 0 ? ` (Includes ₹${fastFee} Fast Track priority)` : ""
  } + Official ${livePricing[srv].govtNote || "Govt Fee"} at actuals.`;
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
      button.textContent = "Submit Request →";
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

    const originalLabel = "Submit Request →";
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
      const estServiceFee =
        (Number(livePricing[srvVal]?.fee) || 0) +
        (procVal === "fast_track" ? Number(livePricing.fast_track?.fee) || 499 : 0);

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

      setStatus("Saving your request…");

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
        serviceFee: estServiceFee,
        paymentStatus: "Unpaid",
        customerRemark: "",
        internalNotes: "",
        documentLink: "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      await addDoc(collection(db, "requests"), requestData);

      setStatus(
        `Request submitted successfully! Your Request ID is ${logicalRequestId}. Track live status anytime in My Requests.`,
        "success"
      );
      form.reset();

      if (districtSelect) {
        districtSelect.dispatchEvent(new Event("change", { bubbles: true }));
      }
      updateFormFeeEstimate();
    } catch (error) {
      console.error("ApnaTehsil request submission error:", error);
      setStatus(`Request was not saved: ${error?.message || "Unknown error"}. Please try again.`, "error");
    } finally {
      button.disabled = false;
      button.textContent = originalLabel;
    }
  });
}
