import { getApp, getApps, initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { addDoc, collection, getFirestore, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const form = document.getElementById("requestForm");
const button = document.getElementById("requestSubmitBtn");
const statusBox = document.getElementById("requestSaveStatus");

if (form && button && statusBox) {
  const setStatus = (message, kind = "info") => {
    statusBox.textContent = message;
    statusBox.className = `request-save-status show ${kind}`;
    statusBox.setAttribute("role", kind === "error" ? "alert" : "status");
  };

  const app = getApps().length ? getApp() : initializeApp(window.APNA_FIREBASE_CONFIG);
  const auth = getAuth(app);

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
    setStatus("Saving your request…");

    try {
      const data = new FormData(form);
      const serviceSelect = document.getElementById("serviceSelect");
      const processingSelect = document.getElementById("processingSelect");
      const districtSelect = document.getElementById("districtSelect");
      const tehsilInput = document.getElementById("tehsilInput");

      const serviceNames = {
        jamabandi: "Jamabandi / Fard",
        mutation: "Mutation / Intkal",
        deed_copy: "Certified Deed Copy",
        girdawari: "Girdawari Record",
        property_search: "13-Year Property Search",
        other_revenue: "Other Revenue Services"
      };
      const processingNames = {
        regular: "Regular Assistance",
        fast_track: "Fast Track"
      };

      const requestData = {
        userId: currentUser.uid,
        userEmail: currentUser.email || "",
        service: serviceSelect?.value || "",
        serviceName: serviceNames[serviceSelect?.value] || serviceSelect?.value || "",
        processing: processingSelect?.value || "",
        processingName: processingNames[processingSelect?.value] || processingSelect?.value || "",
        district: districtSelect?.value || "",
        tehsil: tehsilInput?.value?.trim() || "",
        subTehsil: String(data.get("subTehsil") || "").trim(),
        village: String(data.get("village") || "").trim(),
        owner: String(data.get("owner") || "").trim(),
        record: String(data.get("record") || "").trim(),
        customer: String(data.get("customer") || "").trim(),
        mobile: String(data.get("mobile") || "").trim(),
        purpose: String(data.get("purpose") || "").trim(),
        bank: String(data.get("bank") || "").trim(),
        branch: String(data.get("branch") || "").trim(),
        additionalInfo: String(data.get("additionalInfo") || "").trim(),
        // Customer authorization audit trail
        authorizationConsent: true,
        consentVersion: "v1.0",
        consentAt: serverTimestamp(),
        // Operations & task assignment fields
        status: "Submitted",
        assignedToUid: "",
        assignedToName: "Unassigned",
        assignedToPhone: "",
        dueDate: "",
        govtFee: 0,
        serviceFee: 0,
        paymentStatus: "Unpaid",
        customerRemark: "",
        internalNotes: "",
        documentLink: "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      const db = getFirestore(app);
      const saved = await addDoc(collection(db, "requests"), requestData);
      const reference = "AT-" + saved.id.slice(-8).toUpperCase();

      setStatus(`Request submitted successfully! Reference: ${reference}. Track status anytime in My Account.`, "success");
      form.reset();

      if (districtSelect) {
        districtSelect.dispatchEvent(new Event("change", { bubbles: true }));
      }
    } catch (error) {
      console.error("ApnaTehsil request submission error:", error);
      if (error?.code === "permission-denied") {
        setStatus("Permission denied. Please verify your Firestore security rules.", "error");
      } else {
        setStatus(`Request was not saved: ${error?.message || "Unknown error"}. Please try again.`, "error");
      }
    } finally {
      button.disabled = false;
      button.textContent = originalLabel;
    }
  });
}
