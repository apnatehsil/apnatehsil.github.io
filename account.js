import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  query,
  where,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const FALLBACK_CFG = {
  apiKey: "AIzaSyBsEZ3sfWBxptfpCeiTmaCGA78H2w9ZVAQ",
  authDomain: "apnatehsil-50b30.firebaseapp.com",
  projectId: "apnatehsil-50b30",
  storageBucket: "apnatehsil-50b30.firebasestorage.app",
  messagingSenderId: "139849611787",
  appId: "1:139849611787:web:2403699794e1a54efd250e"
};

const cfg = window.APNA_FIREBASE_CONFIG || FALLBACK_CFG;
const app = getApps().length ? getApps()[0] : initializeApp(cfg);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();
const $ = (id) => document.getElementById(id);

let mode = "login";
let activeUid = null;
let unsubByUid = null;
let unsubByEmail = null;

function stopListeners() {
  if (unsubByUid) {
    unsubByUid();
    unsubByUid = null;
  }
  if (unsubByEmail) {
    unsubByEmail();
    unsubByEmail = null;
  }
}

function status(msg, error = false) {
  const el = $("authStatus");
  if (!el) return;
  el.textContent = msg;
  el.className = "status show " + (error ? "error" : "success");
}

function clearStatus() {
  const el = $("authStatus");
  if (!el) return;
  el.textContent = "";
  el.className = "status";
}

function setMode(next) {
  mode = next;
  clearStatus();
  $("loginTab")?.classList.toggle("active", mode === "login");
  $("signupTab")?.classList.toggle("active", mode === "signup");
  if ($("pageTitle")) {
    $("pageTitle").textContent = mode === "login" ? "Sign in to view My Requests" : "Create your account";
  }
  if ($("pageIntro")) {
    $("pageIntro").textContent =
      mode === "login"
        ? "Sign in with the email you used to submit your property document request."
        : "Register to submit and track your property document requests.";
  }
  if ($("submitBtn")) $("submitBtn").textContent = mode === "login" ? "Sign In" : "Create Account";
  if ($("confirmWrap")) $("confirmWrap").hidden = mode !== "signup";
  if ($("password")) $("password").autocomplete = mode === "login" ? "current-password" : "new-password";
  if ($("resetBtn")) $("resetBtn").hidden = mode === "signup";
}

$("loginTab")?.addEventListener("click", () => setMode("login"));
$("signupTab")?.addEventListener("click", () => setMode("signup"));

$("authForm")?.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  clearStatus();
  const email = $("email").value.trim();
  const password = $("password").value;
  const btn = $("submitBtn");
  btn.disabled = true;
  btn.textContent = mode === "login" ? "Signing in…" : "Creating account…";
  try {
    if (mode === "signup") {
      if (password !== $("confirmPassword").value) throw new Error("Passwords do not match.");
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: email.split("@")[0] });
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }
  } catch (e) {
    const messages = {
      "auth/invalid-credential": "Email or password is incorrect.",
      "auth/email-already-in-use": "This email already has an account. Please sign in.",
      "auth/weak-password": "Use a stronger password (at least 6 characters).",
      "auth/invalid-email": "Please enter a valid email address.",
      "auth/too-many-requests": "Too many attempts. Please wait and try again.",
      "auth/popup-closed-by-user": "Google sign-in was closed before completion.",
      "auth/unauthorized-domain": "This website domain is not authorized in Firebase Authentication."
    };
    status(messages[e.code] || e.message || "Could not complete sign-in. Please try again.", true);
  } finally {
    btn.disabled = false;
    btn.textContent = mode === "login" ? "Sign In" : "Create Account";
  }
});

$("googleBtn")?.addEventListener("click", async () => {
  clearStatus();
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    const messages = {
      "auth/popup-closed-by-user": "Google sign-in was closed before completion.",
      "auth/unauthorized-domain":
        "Add this website domain under Firebase Authentication > Settings > Authorized domains.",
      "auth/operation-not-allowed":
        "Enable Google provider in Firebase Authentication > Sign-in method."
    };
    status(messages[e.code] || e.message || "Google sign-in failed.", true);
  }
});

$("resetBtn")?.addEventListener("click", async () => {
  const email = $("email").value.trim();
  if (!email) {
    status("Enter your email address first, then click Forgot password?", true);
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    status("Password reset email sent. Check your inbox and spam folder.");
  } catch (e) {
    status(e.message || "Could not send reset email.", true);
  }
});

$("logoutBtn")?.addEventListener("click", async () => {
  try {
    stopListeners();
    activeUid = null;
    await signOut(auth);
    status("You have signed out. Sign in with another email if needed.");
  } catch (e) {
    status(e.message, true);
  }
});

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}

function renderRequests(docsMap, listEl) {
  const docs = Array.from(docsMap.values()).sort(
    (a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)
  );

  if (docs.length === 0) {
    listEl.innerHTML = `
      <div style="padding:24px 18px;border:1.5px dashed #c8ded0;border-radius:14px;background:#f8fbf9;text-align:center;">
        <p style="margin:0 0 12px;color:#4e6658;font-size:14px;font-weight:600;">No property document requests found for this account yet.</p>
        <a href="index.html#request" style="display:inline-block;background:#087443;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;font-size:13px;font-weight:800;">+ Submit New Request</a>
      </div>`;
    return;
  }

  listEl.innerHTML =
    `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <h2 style="margin:0;font-size:18px;color:#122e20;">My Requests (${docs.length})</h2>
    </div>` +
    docs
      .map((r) => {
        const ref = r.requestId || "AT-" + r.id.slice(-8).toUpperCase();
        const dateStr = r.createdAt?.toDate ? r.createdAt.toDate().toLocaleDateString("en-IN") : "Just now";
        const govt = Number(r.govtFee) || 0;
        const srv = Number(r.serviceFee) || 0;
        const total = govt + srv;

        return `
          <div style="border:1.5px solid #d5e6dc;border-radius:14px;padding:16px;margin-top:12px;background:#fff;box-shadow:0 5px 0 #dceae1, 0 10px 20px rgba(20,61,36,0.06);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <div>
                <span style="font-family:monospace;font-size:12px;background:#eff8f2;border:1px solid #cce4d5;padding:3px 8px;border-radius:6px;color:#087443;font-weight:800;">${escapeHtml(ref)}</span>
                <strong style="margin-left:8px;font-size:15.5px;color:#102b1f;">${escapeHtml(r.serviceName || r.service || "")}</strong>
              </div>
              <span style="background:#e3f7e9;color:#087443;padding:4px 12px;border-radius:20px;font-size:12px;font-weight:800;">${escapeHtml(r.status || "Submitted")}</span>
            </div>
            <p style="margin:9px 0 4px;font-size:13px;color:#486455;">
              📍 ${escapeHtml(r.village || "")}, Tehsil ${escapeHtml(r.tehsil || "")}, ${escapeHtml(r.district || "")} • Submitted: ${dateStr}
            </p>
            <p style="margin:4px 0;font-size:13px;color:#486455;">
              Owner: <b>${escapeHtml(r.owner || "-")}</b> ${r.record ? `• Record: ${escapeHtml(r.record)}` : ""}
            </p>
            ${
              total > 0
                ? `<p style="margin:6px 0 0;font-size:13px;color:#16271f;">
                    Charges: <b>₹${total}</b> (Service: ₹${srv}${govt > 0 ? ` + Govt: ₹${govt}` : ""}) — 
                    <span style="font-weight:800;color:${r.paymentStatus === "Paid" ? "#087443" : "#9a6000"};">${escapeHtml(r.paymentStatus || "Unpaid")}</span>
                   </p>`
                : ""
            }
            ${
              r.customerRemark
                ? `<div style="margin-top:9px;padding:9px 12px;background:#eff8f2;border:1px solid #cbe4d4;border-radius:9px;font-size:13px;color:#123d28;"><b>Coordinator Update:</b> ${escapeHtml(r.customerRemark)}</div>`
                : ""
            }
            ${
              r.documentLink
                ? `<a href="${escapeHtml(r.documentLink)}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;margin-top:11px;background:#087443;color:#fff;padding:9px 15px;border-radius:9px;text-decoration:none;font-size:12.5px;font-weight:800;">⬇ Download Finished Document</a>`
                : ""
            }
          </div>
        `;
      })
      .join("");
}

onAuthStateChanged(auth, (user) => {
  if ($("sessionLoader")) $("sessionLoader").style.display = "none";

  if (!user) {
    stopListeners();
    activeUid = null;
    if ($("authPanel")) $("authPanel").style.display = "block";
    if ($("signedPanel")) $("signedPanel").style.display = "none";
    return;
  }

  // Always keep only My Requests screen visible when signed in
  if ($("authPanel")) $("authPanel").style.display = "none";
  if ($("signedPanel")) $("signedPanel").style.display = "block";
  if ($("signedEmail")) {
    $("signedEmail").textContent = user.email || user.displayName || user.uid;
  }

  // Avoid tearing down and re-subscribing if the same user's token refreshed
  if (activeUid === user.uid && unsubByUid) {
    return;
  }

  stopListeners();
  activeUid = user.uid;

  const listEl = $("myRequestsList");
  if (!listEl) return;
  listEl.innerHTML = `<p style="color:#5c7065;font-size:14px;">Loading your requests…</p>`;

  const mergedDocs = new Map();
  let uidLoaded = false;

  const qUid = query(collection(db, "requests"), where("userId", "==", user.uid));
  unsubByUid = onSnapshot(
    qUid,
    (snap) => {
      uidLoaded = true;
      snap.docs.forEach((d) => mergedDocs.set(d.id, { id: d.id, ...d.data() }));
      renderRequests(mergedDocs, listEl);
    },
    (error) => {
      console.error("My Requests UID query error:", error);
      if (!mergedDocs.size) {
        listEl.innerHTML = `<p style="color:#a61b1b;background:#fff0f0;padding:12px;border-radius:8px;font-size:13px;">Could not load requests: ${escapeHtml(error.message)}</p>`;
      }
    }
  );

  // Also match requests submitted with the same email address
  if (user.email) {
    const qEmail = query(collection(db, "requests"), where("userEmail", "==", user.email));
    unsubByEmail = onSnapshot(
      qEmail,
      (snap) => {
        snap.docs.forEach((d) => mergedDocs.set(d.id, { id: d.id, ...d.data() }));
        if (uidLoaded || mergedDocs.size > 0) {
          renderRequests(mergedDocs, listEl);
        }
      },
      () => {
        // Ignore if Firestore rules restrict email-based query
      }
    );
  }
});
