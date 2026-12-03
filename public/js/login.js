
import { auth, db, API_BASE_URL } from "./firebase.js";

import {
  signInWithEmailAndPassword,
  signOut,
  reload,
  getIdToken,
  getIdTokenResult,
  sendPasswordResetEmail,
  setPersistence,
  browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  doc,
  getDoc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const $ = (id) => document.getElementById(id);

const form = $("loginForm");
const emailInput = $("email");
const passwordInput = $("password");

function showMessage(id, text, color = "#dc2626") {
  const element = $(id);
  if (!element) return;

  element.textContent = text;
  element.style.color = color;
}

async function prepareSession() {
  await setPersistence(auth, browserSessionPersistence);
}

// ==========================================
// LOGIN
// ==========================================

if (form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;
    const button = $("loginBtn");

    if (button) {
      button.disabled = true;
      button.textContent = "Logging in...";
    }

    showMessage("loginMessage", "");

    try {
      await prepareSession();

      const credential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      const user = credential.user;

      await reload(user);

      if (!user.emailVerified) {
        await signOut(auth);

        showMessage(
          "loginMessage",
          "Please verify your email. Use Resend Verification Email below."
        );

        return;
      }

      await getIdToken(user, true);

      // ADMIN LOGIN ROUTING
      if (
        String(user.email || "").toLowerCase() ===
        "tharwaiphyol@gmail.com"
      ) {
        const tokenResult = await getIdTokenResult(user, true);

        if (tokenResult.claims.admin === true) {
          window.location.replace("admin.html");
          return;
        }

        showMessage(
          "loginMessage",
          "Admin permission required. The administrator account needs the admin: true custom claim."
        );
        return;
      }

      const userRef = doc(db, "users", user.uid);
      const profileSnapshot = await getDoc(userRef);

      if (!profileSnapshot.exists()) {
        await signOut(auth);
        showMessage("loginMessage", "Account profile not found.");
        return;
      }

      const profile = profileSnapshot.data();

      if (profile.status === "unverified") {
        await updateDoc(userRef, {
          status: "pending",
          updatedAt: serverTimestamp()
        });

        window.location.replace("pending.html");
      } else if (profile.status === "pending") {
        window.location.replace("pending.html");
      } else if (profile.status === "approved") {
        window.location.replace("dashboard.html");
      } else {
        await signOut(auth);
        showMessage("loginMessage", "Account is not active. Please contact Admin.");
      }

    } catch (error) {
      console.error("Login error:", error);

      const errors = {
        "auth/invalid-credential": "Incorrect email or password.",
        "auth/user-not-found": "Account not found.",
        "auth/invalid-email": "Invalid email address.",
        "auth/too-many-requests": "Too many attempts. Try again later.",
        "permission-denied": "Firestore permission denied."
      };

      showMessage(
        "loginMessage",
        errors[error.code] || error.message
      );

    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "Login to My Wallet โ’";
      }
    }
  });
}

// ==========================================
// FORGOT PASSWORD
// ==========================================

const forgotButton = $("forgotPasswordBtn");

if (forgotButton) {
  forgotButton.addEventListener("click", async () => {
    const email = emailInput.value.trim().toLowerCase();
    const message = $("forgotMessage");

    if (!message) return;

    message.textContent = "";
    message.className = "";

    if (!email) {
      message.textContent = "Please enter your email address first.";
      message.className = "error";
      emailInput.focus();
      return;
    }

    if (!emailInput.checkValidity()) {
      message.textContent = "Please enter a valid email address.";
      message.className = "error";
      emailInput.focus();
      return;
    }

    forgotButton.disabled = true;
    forgotButton.textContent = "Sending...";

    try {
      await sendPasswordResetEmail(auth, email);

      message.textContent =
        "If an account exists for this email, a password reset link will be sent. Please check your Inbox and Spam folder.";

      message.className = "success";

    } catch (error) {
      console.error("Password reset error:", error);

      const errors = {
        "auth/invalid-email": "Invalid email address.",
        "auth/too-many-requests": "Too many attempts. Please try again later.",
        "auth/network-request-failed": "Network error. Check your internet connection.",
        "auth/operation-not-allowed": "Password reset is disabled in Firebase.",
        "auth/unauthorized-continue-uri": "Firebase reset URL is not authorized.",
        "auth/invalid-continue-uri": "Firebase reset URL is invalid."
      };

      message.textContent =
        errors[error.code] || "Unable to send reset email. Please try again.";

      message.className = "error";

    } finally {
      forgotButton.disabled = false;
      forgotButton.textContent = "Forgot Password?";
    }
  });
}

// ==========================================
// RESEND VERIFICATION EMAIL
// ==========================================

const resendButton = $("resendVerificationBtn");

if (resendButton) {
  resendButton.addEventListener("click", async () => {
    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    if (!email || !password) {
      showMessage(
        "resendMessage",
        "Enter your registered email and password first."
      );
      return;
    }

    resendButton.disabled = true;
    resendButton.textContent = "Sending...";

    showMessage("resendMessage", "");

    let temporaryUser = null;

    try {
      await prepareSession();

      const credential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      temporaryUser = credential.user;

      await reload(temporaryUser);

      if (temporaryUser.emailVerified) {
        await signOut(auth);
        temporaryUser = null;

        showMessage(
          "resendMessage",
          "Your email is already verified. Please Login.",
          "#15803d"
        );

        return;
      }

      const token = await getIdToken(temporaryUser, true);
      const response = await fetch(
        `${API_BASE_URL}/api/email-otp/send`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({})
        }
      );

      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to send verification code.");
      }

      window.location.replace("verify-email.html");
      return;

    } catch (error) {
      console.error("Resend verification error:", error);

      if (temporaryUser) {
        try {
          await signOut(auth);
        } catch (logoutError) {
          console.error(logoutError);
        }
      }

      const errors = {
        "auth/invalid-credential": "Incorrect email or password.",
        "auth/user-not-found": "Account not found.",
        "auth/invalid-email": "Invalid email address.",
        "auth/too-many-requests": "Too many requests. Please wait and try again.",
        "auth/operation-not-allowed": "Email/Password sign-in is not enabled."
      };

      showMessage(
        "resendMessage",
        errors[error.code] || error.message
      );

    } finally {
      resendButton.disabled = false;
      resendButton.textContent = "Resend Verification Email";
    }
  });
}






