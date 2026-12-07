import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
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

const cfg = window.APNA_FIREBASE_CONFIG;
const app = initializeApp(cfg);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();
const $ = (id) => document.getElementById(id);

let mode = "login";
let unsubscribeMyRequests = null;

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
  if ($("pageTitle")) $("pageTitle").textContent = mode === "login" ? "Welcome back" : "Create your account";
  if ($("pageIntro")) {
    $("pageIntro").textContent =
      mode === "login"
        ? "Sign in to view your submitted requests and track status."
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
      status("Account created successfully. You are now signed in.");
    } else {
      await signInWithEmailAndPassword(auth, email, password);
      status("Sign-in successful.");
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
    status("Google sign-in successful.");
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
    await signOut(auth);
    status("You have signed out.");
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

onAuthStateChanged(auth, (user) => {
  if (unsubscribeMyRequests) {
    unsubscribeMyRequests();
    unsubscribeMyRequests = null;
  }

  if (user) {
    if ($("authPanel")) $("authPanel").style.display = "none";
    if ($("signedPanel")) $("signedPanel").style.display = "block";
    if ($("signedEmail")) $("signedEmail").textContent = user.email || user.displayName || "Signed-in user";

    let listEl = $("myRequestsList");
    if (!listEl && $("signedPanel")) {
      listEl = document.createElement("div");
      listEl.id = "myRequestsList";
      listEl.style.marginTop = "22px";
      $("signedPanel").appendChild(listEl);
    }

    if (!listEl) return;
    listEl.innerHTML = `<p style="color:#5c7065;font-size:14px;">Loading your requests…</p>`;

    // Query without orderBy so no composite index is required
    const q = query(collection(db, "requests"), where("userId", "==", user.uid));

    unsubscribeMyRequests = onSnapshot(
      q,
      (snap) => {
        if (snap.empty) {
          listEl.innerHTML = `
            <div style="padding:18px;border:1px dashed #c8ded0;border-radius:12px;background:#f8fbf9;text-align:center;">
              <p style="margin:0 0 10px;color:#5c7065;font-size:14px;">You haven't submitted any document requests yet.</p>
              <a href="index.html#request" style="display:inline-block;background:#087443;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:700;">+ Submit New Request</a>
            </div>`;
          return;
        }

        // Sort newest first in browser
        const docs = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));

        listEl.innerHTML =
          `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <h3 style="margin:0;font-size:17px;color:#163d2b;">My Submitted Requests (${docs.length})</h3>
            <a href="index.html#request" style="color:#087443;font-size:13px;font-weight:700;text-decoration:none;">+ New Request</a>
          </div>` +
          docs
            .map((r) => {
              const ref = r.requestId || "AT-" + r.id.slice(-8).toUpperCase();
              const dateStr = r.createdAt?.toDate ? r.createdAt.toDate().toLocaleDateString("en-IN") : "Just now";
              const govt = Number(r.govtFee) || 0;
              const srv = Number(r.serviceFee) || 0;
              const total = govt + srv;

              return `
                <div style="border:1px solid #d8e5dd;border-radius:12px;padding:15px;margin-top:12px;background:#fff;box-shadow:0 4px 14px rgba(20,61,36,0.04);">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                    <div>
                      <span style="font-family:monospace;font-size:12px;background:#f0f6f2;padding:2px 7px;border-radius:5px;color:#087443;font-weight:700;">${escapeHtml(ref)}</span>
                      <strong style="margin-left:6px;font-size:15px;">${escapeHtml(r.serviceName || r.service || "")}</strong>
                    </div>
                    <span style="background:#e3f7e9;color:#087443;padding:4px 11px;border-radius:20px;font-size:12px;font-weight:800;">${escapeHtml(r.status || "Submitted")}</span>
                  </div>
                  <p style="margin:8px 0 4px;font-size:13px;color:#486455;">
                    📍 ${escapeHtml(r.village || "")}, Tehsil ${escapeHtml(r.tehsil || "")}, ${escapeHtml(r.district || "")} • Submitted: ${dateStr}
                  </p>
                  <p style="margin:4px 0;font-size:13px;color:#486455;">
                    Owner: <b>${escapeHtml(r.owner || "-")}</b> ${r.record ? `• Record: ${escapeHtml(r.record)}` : ""}
                  </p>
                  ${
                    total > 0
                      ? `<p style="margin:6px 0 0;font-size:13px;color:#16271f;">
                          Charges: <b>₹${total}</b> (Service: ₹${srv}${govt > 0 ? ` + Govt: ₹${govt}` : ""}) — 
                          <span style="font-weight:700;color:${r.paymentStatus === "Paid" ? "#087443" : "#9a6000"};">${escapeHtml(r.paymentStatus || "Unpaid")}</span>
                         </p>`
                      : ""
                  }
                  ${
                    r.customerRemark
                      ? `<div style="margin-top:8px;padding:8px 11px;background:#eef6ff;border-radius:8px;font-size:13px;color:#1d4e89;"><b>Update:</b> ${escapeHtml(r.customerRemark)}</div>`
                      : ""
                  }
                  ${
                    r.documentLink
                      ? `<a href="${escapeHtml(r.documentLink)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:10px;background:#087443;color:#fff;padding:8px 14px;border-radius:8px;text-decoration:none;font-size:12px;font-weight:700;">⬇ Download Document</a>`
                      : ""
                  }
                </div>
              `;
            })
            .join("");

        if (window.location.hash === "#myRequestsList") {
          listEl.scrollIntoView({ behavior: "smooth" });
        }
      },
      (error) => {
        console.error("My Requests load error:", error);
        listEl.innerHTML = `<p style="color:#a61b1b;background:#fff0f0;padding:12px;border-radius:8px;font-size:13px;">Could not load requests: ${escapeHtml(error.message)}</p>`;
      }
    );
  } else {
    if ($("authPanel")) $("authPanel").style.display = "block";
    if ($("signedPanel")) $("signedPanel").style.display = "none";
  }
});
