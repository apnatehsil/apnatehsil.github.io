import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
try{const app=initializeApp(window.APNA_FIREBASE_CONFIG);const auth=getAuth(app);const link=document.getElementById('accountNavLink');if(link)onAuthStateChanged(auth,user=>{link.textContent=user?'My Account':'Sign In / Account';});}catch(e){console.warn('ApnaTehsil account status unavailable:',e);}
