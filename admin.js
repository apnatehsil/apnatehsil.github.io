import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  getFirestore, collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
  query, where, orderBy, onSnapshot, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const $ = (id) => document.getElementById(id);

const FALLBACK_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBsEZ3sfWBxptfpCeiTmaCGA78H2w9ZVAQ",
  authDomain: "apnatehsil-50b30.firebaseapp.com",
  projectId: "apnatehsil-50b30",
  storageBucket: "apnatehsil-50b30.firebasestorage.app",
  messagingSenderId: "139849611787",
  appId: "1:139849611787:web:2403699794e1a54efd250e",
  measurementId: "G-YEKRJ61977"
};

const firebaseCfg = window.APNA_FIREBASE_CONFIG || FALLBACK_FIREBASE_CONFIG;
const app = initializeApp(firebaseCfg);
const auth = getAuth(app);
const db = getFirestore(app);

const BOOTSTRAP_ADMINS = ["apnatehsil@gmail.com"];
const DRIVE_WEBAPP_URL = "https://script.google.com/macros/s/AKfycbyDF6Nz3DWzrcz0DkXcVFw11kqSv3hGm2DBxAEaJUpaVmP5cfgTXtVkmSMWfXMPq_HSvg/exec";
const DRIVE_UPLOAD_SECRET = "ApnaTehsil2026SecureKey";

const SERVICE_CATALOG = [
  { key: "deed_copy", label: "Certified Deed Copy", defaultFee: 499, defaultGovt: "Govt Fee", defaultTat: "Est. 3–5 Working Days" },
  { key: "jamabandi", label: "Jamabandi / Fard", defaultFee: 299, defaultGovt: "Govt Fee", defaultTat: "Est. 1–3 Working Days" },
  { key: "mutation", label: "Mutation / Intkal", defaultFee: 349, defaultGovt: "Govt Fee", defaultTat: "Est. 2–4 Working Days" },
  { key: "girdawari", label: "Khasra Girdawari", defaultFee: 299, defaultGovt: "Govt Fee", defaultTat: "Est. 2–4 Working Days" },
  { key: "property_search", label: "13-Year Title Chain Package", defaultFee: 1499, defaultGovt: "Govt Fee", defaultTat: "Est. 5–7 Working Days" },
  { key: "other_revenue", label: "Rent Agreement & Other Services", defaultFee: 399, defaultGovt: "Stamp Duty", defaultTat: "Est. 1–2 Working Days" }
];

let currentStaff = null;
let allRequests = [];
let staffList = [];
let unsubscribeRequests = null;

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
  if (!result.ok) throw new Error(result.error || "Drive upload failed.");
  return result;
}

function showLoginAlert(msg, type = "error") {
  const el = $("loginAlert");
  if (!el) return;
  el.textContent = msg;
  el.className = `alert show ${type}`;
}

$("adminLoginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("loginAlert").className = "alert";
  const submitBtn = $("adminLoginForm").querySelector('button[type="submit"]');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Signing In…";
  }

  try {
    await signInWithEmailAndPassword(auth, $("adminEmail").value.trim(), $("adminPassword").value);
  } catch (err) {
    console.error("Admin sign-in error:", err);
    showLoginAlert(err.message || "Sign-in failed.");
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign In to Portal";
    }
  }
});

$("adminLogoutBtn").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async (user) => {
  if (unsubscribeRequests) {
    unsubscribeRequests();
    unsubscribeRequests = null;
  }

  if (!user) {
    $("loginGate").style.display = "block";
    $("opsApp").style.display = "none";
    $("staffHeaderInfo").style.display = "none";
    return;
  }

  try {
    let staffData = null;
    try {
      const staffSnap = await getDoc(doc(db, "staff", user.uid));
      if (staffSnap.exists()) {
        staffData = staffSnap.data();
      }
    } catch (readErr) {
      console.warn("Could not read staff doc directly:", readErr);
    }

    if (staffData) {
      currentStaff = { uid: user.uid, ...staffData };
    } else if (BOOTSTRAP_ADMINS.includes((user.email || "").toLowerCase())) {
      currentStaff = {
        uid: user.uid,
        name: user.displayName || "Super Admin",
        email: user.email,
        role: "admin",
        phone: "919540234567"
      };
      try {
        await setDoc(doc(db, "staff", user.uid), currentStaff, { merge: true });
      } catch (writeErr) {
        console.warn("Could not write bootstrap staff doc (continuing as admin):", writeErr);
      }
    } else {
      await signOut(auth);
      showLoginAlert("Access denied: Your account is not registered as ApnaTehsil staff.");
      return;
    }

    $("loginGate").style.display = "none";
    $("opsApp").style.display = "block";
    $("staffHeaderInfo").style.display = "flex";
    $("staffNameDisplay").textContent = currentStaff.name || currentStaff.email;
    $("staffRoleBadge").textContent = currentStaff.role;

    const isAdmin = currentStaff.role === "admin";
    $("teamTabBtn").style.display = isAdmin ? "inline-flex" : "none";
    $("pricingTabBtn").style.display = isAdmin ? "inline-flex" : "none";
    $("editAssignee").disabled = !isAdmin;
    $("deleteRequestModalBtn").style.display = isAdmin ? "inline-flex" : "none";

    if (isAdmin) {
      await loadStaffList();
      await loadPricingSettings();
    }
    subscribeToRequests(isAdmin, user.uid);
  } catch (err) {
    console.error(err);
    showLoginAlert("Error loading portal: " + (err.message || "Check Firestore rules."));
  }
});

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    $("requestsTab").style.display = btn.dataset.tab === "requestsTab" ? "block" : "none";
    $("pricingTab").style.display = btn.dataset.tab === "pricingTab" ? "block" : "none";
    $("teamTab").style.display = btn.dataset.tab === "teamTab" ? "block" : "none";
  });
});

// Load & Save Facility Charges (settings/pricing)
async function loadPricingSettings() {
  try {
    const snap = await getDoc(doc(db, "settings", "pricing"));
    const saved = snap.exists() ? snap.data() : {};
    const container = $("pricingFieldsContainer");

    container.innerHTML =
      SERVICE_CATALOG.map((item) => {
        const cur = saved[item.key] || {};
        const fee = cur.fee ?? item.defaultFee;
        const govtNote = cur.govtNote ?? item.defaultGovt;
        const tat = cur.tat ?? item.defaultTat;
        return `
          <div class="price-item">
            <h4>${escapeHtml(item.label)}</h4>
            <div class="field">
              <label>ApnaTehsil Starting Fee (₹)</label>
              <input type="number" id="cfg_fee_${item.key}" min="0" step="1" value="${fee}" required>
            </div>
            <div class="field">
              <label>Govt Fee / Duty Label</label>
              <input type="text" id="cfg_govt_${item.key}" value="${escapeHtml(govtNote)}" placeholder="e.g., Govt Fee">
            </div>
            <div class="field" style="margin-bottom:0;">
              <label>Estimated Turnaround Text</label>
              <input type="text" id="cfg_tat_${item.key}" value="${escapeHtml(tat)}" placeholder="e.g., Est. 1–3 Working Days">
            </div>
          </div>
        `;
      }).join("") +
      `
        <div class="price-item" style="background:#fffdf6;border-color:#e5d29c;">
          <h4>⚡ Fast Track Priority Premium</h4>
          <div class="field" style="margin-bottom:0;">
            <label>Additional Fast Track Charge (₹)</label>
            <input type="number" id="cfg_fee_fast_track" min="0" step="1" value="${saved.fast_track?.fee ?? 499}" required>
          </div>
        </div>
      `;
  } catch (err) {
    console.warn("Could not load pricing settings:", err);
  }
}

$("pricingForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("savePricingBtn");
  const statusEl = $("pricingSaveStatus");
  btn.disabled = true;
  statusEl.textContent = "Saving…";

  try {
    const payload = {
      fast_track: { fee: Number($("cfg_fee_fast_track").value) || 0 },
      updatedAt: serverTimestamp()
    };
    SERVICE_CATALOG.forEach((item) => {
      payload[item.key] = {
        fee: Number($(`cfg_fee_${item.key}`).value) || 0,
        govtNote: $(`cfg_govt_${item.key}`).value.trim() || "Govt Fee",
        tat: $(`cfg_tat_${item.key}`).value.trim() || ""
      };
    });

    await setDoc(doc(db, "settings", "pricing"), payload, { merge: true });
    statusEl.textContent = "✓ Charges updated live on website!";
    setTimeout(() => (statusEl.textContent = ""), 4000);
  } catch (err) {
    console.error(err);
    alert("Could not save charges: " + err.message);
    statusEl.textContent = "";
  } finally {
    btn.disabled = false;
  }
});

// Load Team Members
async function loadStaffList() {
  try {
    const snap = await getDocs(collection(db, "staff"));
    staffList = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));

    const filterSel = $("filterAssignee");
    const editSel = $("editAssignee");
    filterSel.innerHTML = `<option value="">All Team Members</option><option value="UNASSIGNED">Unassigned Only</option>`;
    editSel.innerHTML = `<option value="">-- Unassigned --</option>`;

    staffList.forEach((s) => {
      const label = `${s.name} (${s.role})`;
      filterSel.insertAdjacentHTML("beforeend", `<option value="${s.uid}">${label}</option>`);
      editSel.insertAdjacentHTML("beforeend", `<option value="${s.uid}">${label}</option>`);
    });

    $("teamTableBody").innerHTML = staffList.map((s) => `
      <tr>
        <td><b>${escapeHtml(s.name || "")}</b></td>
        <td>${escapeHtml(s.email || "")}</td>
        <td>${escapeHtml(s.phone || "")}</td>
        <td><span class="pill st-Docs">${escapeHtml(s.role || "executive")}</span></td>
        <td style="font-family:monospace;font-size:11px;">${escapeHtml(s.uid)}</td>
        <td><button class="btn btn-danger" onclick="removeStaff('${s.uid}')">Remove</button></td>
      </tr>
    `).join("");
  } catch (err) {
    console.warn("Could not load staff list:", err);
  }
}

window.removeStaff = async (uid) => {
  if (!confirm("Remove this team member's portal access?")) return;
  await deleteDoc(doc(db, "staff", uid));
  await loadStaffList();
};

$("staffForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const uid = $("staffUid").value.trim();
  await setDoc(doc(db, "staff", uid), {
    uid,
    name: $("staffName").value.trim(),
    phone: $("staffPhone").value.trim(),
    email: $("staffEmail").value.trim(),
    role: $("staffRole").value,
    updatedAt: serverTimestamp()
  }, { merge: true });
  $("staffForm").reset();
  await loadStaffList();
  alert("Team member saved.");
});

// Real-time Requests Listener
function subscribeToRequests(isAdmin, uid) {
  const reqRef = collection(db, "requests");
  const q = isAdmin
    ? query(reqRef, orderBy("createdAt", "desc"))
    : query(reqRef, where("assignedToUid", "==", uid), orderBy("createdAt", "desc"));

  unsubscribeRequests = onSnapshot(q, (snapshot) => {
    allRequests = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    populateDistrictFilter();
    updateKPIs();
    renderRequestsTable();
  });
}

function populateDistrictFilter() {
  const currentVal = $("filterDistrict").value;
  const districts = [...new Set(allRequests.map((r) => r.district).filter(Boolean))].sort();
  $("filterDistrict").innerHTML = `<option value="">All Districts</option>` +
    districts.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join("");
  $("filterDistrict").value = currentVal;
}

function updateKPIs() {
  $("kpiTotal").textContent = allRequests.length;
  $("kpiUnassigned").textContent = allRequests.filter((r) => !r.assignedToUid).length;
  $("kpiProgress").textContent = allRequests.filter((r) =>
    ["Docs Verified", "Applied at Tehsil", "Ready for Delivery"].includes(r.status)
  ).length;
  $("kpiCompleted").textContent = allRequests.filter((r) => r.status === "Completed").length;
  $("kpiUnpaid").textContent = allRequests.filter((r) => r.paymentStatus !== "Paid").length;
}

function getLogicalRef(r) {
  return r.requestId || "AT-" + r.id.slice(-8).toUpperCase();
}

// Delete a Request from both `requests` and `applications` (Admin Only)
window.deleteRequestRecord = async (docId) => {
  if (currentStaff?.role !== "admin") return;
  const r = allRequests.find((item) => item.id === docId);
  const label = r ? getLogicalRef(r) : docId;
  if (!confirm(`Permanently delete request ${label}? This cannot be undone.`)) return;

  try {
    await deleteDoc(doc(db, "requests", docId));
    try {
      await deleteDoc(doc(db, "applications", docId));
    } catch {
      // Ignore if no matching document exists in applications
    }
    if ($("editDocId").value === docId) {
      closeModal();
    }
  } catch (err) {
    console.error(err);
    alert("Could not delete request: " + err.message);
  }
};

function renderRequestsTable() {
  const term = $("searchInput").value.trim().toLowerCase();
  const st = $("filterStatus").value;
  const dist = $("filterDistrict").value;
  const assignee = $("filterAssignee").value;
  const prio = $("filterPriority").value;
  const isAdmin = currentStaff?.role === "admin";

  const filtered = allRequests.filter((r) => {
    const ref = getLogicalRef(r).toLowerCase();
    const hay = `${ref} ${r.customer} ${r.mobile} ${r.owner} ${r.record} ${r.village} ${r.tehsil}`.toLowerCase();
    if (term && !hay.includes(term)) return false;
    if (st && r.status !== st) return false;
    if (dist && r.district !== dist) return false;
    if (assignee === "UNASSIGNED" && r.assignedToUid) return false;
    if (assignee && assignee !== "UNASSIGNED" && r.assignedToUid !== assignee) return false;
    if (prio && r.processing !== prio) return false;
    return true;
  });

  if (!filtered.length) {
    $("requestsTableBody").innerHTML = `<tr><td colspan="7" style="text-align:center;padding:24px;color:#5c7065;">No matching requests found.</td></tr>`;
    return;
  }

  $("requestsTableBody").innerHTML = filtered.map((r) => {
    const ref = getLogicalRef(r);
    const dateStr = r.createdAt?.toDate ? r.createdAt.toDate().toLocaleDateString("en-IN") : "Just now";
    const statusClass = "st-" + (r.status || "Submitted").split(" ")[0];
    const totalFee = (Number(r.govtFee) || 0) + (Number(r.serviceFee) || 0);
    const cleanPhone = String(r.mobile || "").replace(/\D/g, "");
    const custWaPhone = cleanPhone.length === 10 ? "91" + cleanPhone : cleanPhone;
    const custMsg = encodeURIComponent(
      `Hello ${r.customer || ""}, update on your ApnaTehsil request *${ref}* (${r.serviceName || r.service}): Status is *${r.status}*. ${r.customerRemark ? "Note: " + r.customerRemark : ""}`
    );

    let staffWaBtn = "";
    if (r.assignedToPhone) {
      const staffMsg = encodeURIComponent(
        `*ApnaTehsil Task Assigned*\nRequest ID: ${ref}\nService: ${r.serviceName}\nLocation: ${r.village}, ${r.tehsil} (${r.district})\nOwner: ${r.owner}\nKhewat/Khasra: ${r.record || "N/A"}\nDue: ${r.dueDate || "ASAP"}`
      );
      staffWaBtn = `<a class="btn btn-outline" style="padding:5px 8px;font-size:11px;" target="_blank" href="https://wa.me/${r.assignedToPhone}?text=${staffMsg}">📲 Exec WA</a>`;
    }

    return `
      <tr>
        <td>
          <b style="font-family:monospace;color:#087443;">${escapeHtml(ref)}</b><br>
          <small style="color:#5c7065;">${dateStr}</small><br>
          ${r.processing === "fast_track" ? `<span class="fast-tag">⚡ FAST TRACK</span>` : `<small>Regular</small>`}
        </td>
        <td>
          <b>${escapeHtml(r.customer || "-")}</b><br>
          <small>${escapeHtml(r.mobile || "-")}</small><br>
          <small style="color:${r.authorizationConsent ? "#087443" : "#a61b1b"};font-weight:700;">
            ${r.authorizationConsent ? "✓ Auth Consent Signed" : "⚠ No Consent"}
          </small>
          ${r.customerFileUrl ? `<br><a href="${escapeHtml(r.customerFileUrl)}" target="_blank" style="font-size:11px;color:#1d4e89;font-weight:700;">📎 Client File</a>` : ""}
        </td>
        <td>
          <b>${escapeHtml(r.serviceName || r.service || "-")}</b><br>
          <small>${escapeHtml(r.village || "")}, ${escapeHtml(r.tehsil || "")} (${escapeHtml(r.district || "")})</small><br>
          <small>Owner: <b>${escapeHtml(r.owner || "-")}</b> | Rec: ${escapeHtml(r.record || "-")}</small>
        </td>
        <td>
          <b>${escapeHtml(r.assignedToName || "Unassigned")}</b><br>
          ${r.dueDate ? `<small>Due: ${escapeHtml(r.dueDate)}</small><br>` : ""}
          ${staffWaBtn}
        </td>
        <td>
          <b>₹${totalFee}</b> <small>(G:₹${r.govtFee || 0} + S:₹${r.serviceFee || 0})</small><br>
          <small style="font-weight:700;color:${r.paymentStatus === "Paid" ? "#087443" : "#9a6000"};">${escapeHtml(r.paymentStatus || "Unpaid")}</small>
        </td>
        <td>
          <span class="pill ${statusClass}">${escapeHtml(r.status || "Submitted")}</span>
          ${r.documentLink ? `<br><a href="${escapeHtml(r.documentLink)}" target="_blank" style="font-size:11px;color:#087443;font-weight:700;">✓ Finished Doc</a>` : ""}
          ${r.customerRemark ? `<br><small style="color:#5c7065;">${escapeHtml(r.customerRemark)}</small>` : ""}
        </td>
        <td>
          <div style="display:flex;flex-direction:column;gap:5px;">
            <button class="btn btn-primary" style="padding:6px 10px;font-size:12px;" onclick="openEditModal('${r.id}')">Edit / Upload</button>
            ${custWaPhone ? `<a class="btn btn-wa" style="padding:6px 10px;font-size:12px;" target="_blank" href="https://wa.me/${custWaPhone}?text=${custMsg}">WhatsApp Client</a>` : ""}
            ${isAdmin ? `<button class="btn btn-danger" style="padding:5px 10px;font-size:11px;" onclick="deleteRequestRecord('${r.id}')">🗑 Delete</button>` : ""}
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

["searchInput", "filterStatus", "filterDistrict", "filterAssignee", "filterPriority"].forEach((id) => {
  $(id).addEventListener("input", renderRequestsTable);
  $(id).addEventListener("change", renderRequestsTable);
});

function refreshFinishedFileUI(link) {
  $("editDocumentLink").value = link || "";
  if (link) {
    $("currentFinishedFileLabel").innerHTML = `✓ Finished file ready: <a href="${escapeHtml(link)}" target="_blank">View / Download</a>`;
    $("deleteFinishedDocBtn").style.display = "inline-flex";
  } else {
    $("currentFinishedFileLabel").textContent = "No finished document uploaded yet.";
    $("deleteFinishedDocBtn").style.display = "none";
  }
}

window.openEditModal = (docId) => {
  const r = allRequests.find((item) => item.id === docId);
  if (!r) return;

  $("editDocId").value = r.id;
  $("modalTitle").textContent = `Manage Request ${getLogicalRef(r)}`;
  $("editStatus").value = r.status || "Submitted";
  $("editAssignee").value = r.assignedToUid || "";
  $("editDueDate").value = r.dueDate || "";

  $("editService").value = r.service || "jamabandi";
  $("editProcessing").value = r.processing || "regular";
  $("editDistrict").value = r.district || "";
  $("editTehsil").value = r.tehsil || "";
  $("editSubTehsil").value = r.subTehsil || "";
  $("editVillage").value = r.village || "";
  $("editOwner").value = r.owner || "";
  $("editRecord").value = r.record || "";
  $("editPurposeBank").value = [r.purpose, r.bank, r.branch].filter(Boolean).join(" - ");
  $("editCustomer").value = r.customer || "";
  $("editMobile").value = r.mobile || "";
  $("editAdditionalInfo").value = r.additionalInfo || "";

  if (r.customerFileUrl) {
    $("customerAttachmentBox").style.display = "block";
    $("customerAttachmentLink").href = r.customerFileUrl;
    $("customerAttachmentLink").textContent = r.customerFileName || "Open Customer File";
  } else {
    $("customerAttachmentBox").style.display = "none";
  }

  $("editGovtFee").value = r.govtFee || 0;
  $("editServiceFee").value = r.serviceFee || 0;
  $("editPaymentStatus").value = r.paymentStatus || "Unpaid";
  $("editCustomerRemark").value = r.customerRemark || "";
  $("editFinishedFile").value = "";
  refreshFinishedFileUI(r.documentLink || "");
  $("editInternalNotes").value = r.internalNotes || "";

  $("editModal").classList.add("open");
};

// Delete wrongly uploaded Finished Document
$("deleteFinishedDocBtn").addEventListener("click", async () => {
  const docId = $("editDocId").value;
  if (!docId) return;
  if (!confirm("Remove the uploaded finished document from this request?")) return;

  try {
    await updateDoc(doc(db, "requests", docId), {
      documentLink: "",
      updatedAt: serverTimestamp()
    });
    $("editFinishedFile").value = "";
    refreshFinishedFileUI("");
  } catch (err) {
    alert("Error removing finished document: " + err.message);
  }
});

// Remove Customer Supporting File if needed
$("deleteCustomerDocBtn").addEventListener("click", async () => {
  const docId = $("editDocId").value;
  if (!docId) return;
  if (!confirm("Remove the customer's attached file link from this request?")) return;

  try {
    await updateDoc(doc(db, "requests", docId), {
      customerFileUrl: "",
      customerFileName: "",
      updatedAt: serverTimestamp()
    });
    $("customerAttachmentBox").style.display = "none";
  } catch (err) {
    alert("Error removing client file: " + err.message);
  }
});

// Delete Request from inside Modal
$("deleteRequestModalBtn").addEventListener("click", () => {
  const docId = $("editDocId").value;
  if (docId) window.deleteRequestRecord(docId);
});

const closeModal = () => $("editModal").classList.remove("open");
$("closeModalBtn").addEventListener("click", closeModal);
$("cancelEditBtn").addEventListener("click", closeModal);

$("editRequestForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const docId = $("editDocId").value;
  const btn = $("saveEditBtn");
  btn.disabled = true;
  btn.textContent = "Saving…";

  try {
    let finalDocumentLink = $("editDocumentLink").value.trim();
    const finishedFile = $("editFinishedFile")?.files?.[0];
    if (finishedFile) {
      if (finishedFile.size > 15 * 1024 * 1024) {
        throw new Error("Finished file must be smaller than 15 MB.");
      }
      btn.textContent = "Uploading to Drive…";
      const reqObj = allRequests.find((item) => item.id === docId);
      const reqCode = getLogicalRef(reqObj || { id: docId });
      const uploaded = await uploadToGoogleDrive(finishedFile, `${reqCode}_FINAL`, "finished");
      finalDocumentLink = uploaded.downloadUrl;
    }

    const selectedUid = $("editAssignee").value;
    const assignedStaff = staffList.find((s) => s.uid === selectedUid);
    const serviceSel = $("editService");

    const updates = {
      status: $("editStatus").value,
      dueDate: $("editDueDate").value,
      service: serviceSel.value,
      serviceName: serviceSel.options[serviceSel.selectedIndex].text,
      processing: $("editProcessing").value,
      processingName: $("editProcessing").value === "fast_track" ? "Fast Track" : "Regular Assistance",
      district: $("editDistrict").value.trim(),
      tehsil: $("editTehsil").value.trim(),
      subTehsil: $("editSubTehsil").value.trim(),
      village: $("editVillage").value.trim(),
      owner: $("editOwner").value.trim(),
      record: $("editRecord").value.trim(),
      customer: $("editCustomer").value.trim(),
      mobile: $("editMobile").value.trim(),
      additionalInfo: $("editAdditionalInfo").value.trim(),
      govtFee: Number($("editGovtFee").value) || 0,
      serviceFee: Number($("editServiceFee").value) || 0,
      paymentStatus: $("editPaymentStatus").value,
      customerRemark: $("editCustomerRemark").value.trim(),
      documentLink: finalDocumentLink,
      internalNotes: $("editInternalNotes").value.trim(),
      updatedAt: serverTimestamp()
    };

    if (currentStaff.role === "admin") {
      updates.assignedToUid = selectedUid || "";
      updates.assignedToName = assignedStaff ? assignedStaff.name : "Unassigned";
      updates.assignedToPhone = assignedStaff ? assignedStaff.phone : "";
    }

    await updateDoc(doc(db, "requests", docId), updates);
    closeModal();
  } catch (err) {
    console.error(err);
    alert("Error saving changes: " + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Save Changes";
  }
});

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}
