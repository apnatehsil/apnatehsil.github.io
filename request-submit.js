import { getApp, getApps, initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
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

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const originalLabel = button.textContent;
    button.disabled = true;
    button.textContent = "Submitting…";
    setStatus("Checking your sign-in and saving your request…");

    try {
      if (!window.APNA_FIREBASE_CONFIG || !window.APNA_FIREBASE_CONFIG.projectId) {
        throw new Error("Firebase configuration is missing. Check firebase-config.js.");
      }

      const app = getApps().length ? getApp() : initializeApp(window.APNA_FIREBASE_CONFIG);
      const auth = getAuth(app);
      await auth.authStateReady();
      const user = auth.currentUser;

      if (!user) {
        setStatus("Please sign in to your ApnaTehsil account, then submit your request again.", "error");
        return;
      }

      const data = new FormData(form);
      const serviceSelect = document.getElementById("serviceSelect");
      const processingSelect = document.getElementById("processingSelect");
      const districtSelect = document.getElementById("districtSelect");
      const tehsilSelect = document.getElementById("tehsilInput");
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
        userId: user.uid,
        userEmail: user.email || "",
        service: serviceSelect?.value || "",
        serviceName: serviceNames[serviceSelect?.value] || serviceSelect?.value || "",
        processing: processingSelect?.value || "",
        processingName: processingNames[processingSelect?.value] || processingSelect?.value || "",
        district: districtSelect?.value || "",
        tehsil: tehsilSelect?.value || "",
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
        status: "Submitted",
        createdAt: serverTimestamp()
      };

      const db = getFirestore(app);
      const saved = await addDoc(collection(db, "requests"), requestData);
      const reference = "AT-" + saved.id.slice(-8).toUpperCase();
      setStatus(`Request submitted successfully. Your reference number is ${reference}. Our team will review it and contact you.`, "success");
      form.reset();
      if (districtSelect) {
        districtSelect.dispatchEvent(new Event("change", { bubbles: true }));
      }
    } catch (error) {
      console.error("ApnaTehsil request submission error:", error);
      const code = error?.code || "";
      if (code === "permission-denied") {
        setStatus("Firebase denied this request. Please confirm Firestore rules are published, the website is signed in, and the request uses the correct project and collection.", "error");
      } else {
        setStatus(`Request was not saved: ${error?.message || "Unknown error"}. Please try again.`, "error");
      }
    } finally {
      button.disabled = false;
      button.textContent = originalLabel;
    }
  });
}
