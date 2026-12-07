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
  orderBy,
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
  el.textContent = msg;
  el.className = "status show " + (error ? "error" : "success");
}

function clearStatus() {
  const el = $("authStatus");
  el.textContent = "";
  el.className = "status";
}

function setMode(next) {
  mode = next;
  clearStatus();
  $("loginTab").classList.toggle("active", mode === "login");
  $("signupTab").classList.toggle("active", mode === "signup");
  $("pageTitle").textContent = mode === "login" ? "Welcome back" : "Create your account";
  $("pageIntro").textContent =
    mode === "login"
      ? "Sign in to your ApnaTehsil account."
      : "Register to use ApnaTehsil account features.";
  $("submitBtn").textContent = mode === "login" ? "Sign In" : "Create Account";
  $("confirmWrap").hidden = mode !== "signup";
  $("password").autocomplete = mode === "login" ? "current-password" : "new-password";
  $("resetBtn").hidden = mode === "signup";
}

$("loginTab").addEventListener("click", () => setMode("login"));
$("signupTab").addEventListener("click", () => setMode("signup"));

$("authForm").addEventListener("submit", async (ev) => {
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

$("googleBtn").addEventListener("click", async () => {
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

$("resetBtn").addEventListener("click", async () => {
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

$("logoutBtn").addEventListener("click", async () => {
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
    $("authPanel").style.display = "none";
    $("signedPanel").style.display = "block";
    $("signedEmail").textContent = user.email || user.displayName || "Signed-in user";

    let listEl = $("myRequestsList");
    if (!listEl) {
      listEl = document.createElement("div");
      listEl.id = "myRequestsList";
      listEl.style.marginTop = "20px";
      $("signedPanel").appendChild(listEl);
    }

    const q = query(
      collection(db, "requests"),
      where("userId", "==", user.uid),
      orderBy("createdAt", "desc")
    );

    unsubscribeMyRequests = onSnapshot(q, (snap) => {
      if (snap.empty) {
        listEl.innerHTML = `<p style="color:#5c7065;font-size:14px;">No document requests submitted yet. <a href="index.html#request" style="color:#087443;font-weight:700;">Submit a new request →</a></p>`;
        return;
      }

      listEl.innerHTML =
        `<h3 style="margin:0 0 10px;font-size:16px;color:#163d2b;">Your Document Requests</h3>` +
        snap.docs
          .map((d) => {
            const r = d.data();
            const ref = "AT-" + d.id.slice(-8).toUpperCase();
            const total = (Number(r.govtFee) || 0) + (Number(r.serviceFee) || 0);
            return `
              <div style="border:1px solid #d8e5dd;border-radius:12px;padding:14px;margin-top:12px;background:#fff;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                  <strong>${escapeHtml(ref)} — ${escapeHtml(r.serviceName || r.service || "")}</strong>
                  <span style="background:#e3f7e9;color:#087443;padding:3px 10px;border-radius:20px;font-size:12px;font-weight:700;">${escapeHtml(r.status || "Submitted")}</span>
                </div>
                <p style="margin:6px 0;font-size:13px;color:#486455;">${escapeHtml(r.village || "")}, ${escapeHtml(r.tehsil || "")} (${escapeHtml(r.district || "")}) • Owner: ${escapeHtml(r.owner || "")}</p>
                ${total > 0 ? `<p style="margin:4px 0;font-size:13px;">Total Charges: <b>₹${total}</b> (${escapeHtml(r.paymentStatus || "Unpaid")})</p>` : ""}
                ${r.customerRemark ? `<p style="margin:4px 0;font-size:13px;color:#1d4e89;">Update: ${escapeHtml(r.customerRemark)}</p>` : ""}
                ${r.documentLink ? `<a href="${escapeHtml(r.documentLink)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:8px;background:#087443;color:#fff;padding:7px 12px;border-radius:7px;text-decoration:none;font-size:12px;font-weight:700;">⬇ Download Document</a>` : ""}
              </div>
            `;
          })
          .join("");
    });
  } else {
    $("authPanel").style.display = "block";
    $("signedPanel").style.display = "none";
  }
});
