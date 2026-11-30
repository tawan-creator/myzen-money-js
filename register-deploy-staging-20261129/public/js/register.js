
import { auth, db } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  signOut,
  reload,
  getIdToken,
  getIdTokenResult
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

// ==========================================
// MYZEN MONEY - REGISTER + PROFILE RECOVERY
// ==========================================

const form = document.getElementById("registerForm");
const registerBtn = document.getElementById("registerBtn");
const message = document.getElementById("registerMessage");

const countryInput = document.getElementById("country");
const nameInput = document.getElementById("name");
const nrcInput = document.getElementById("nrc");
const phoneInput = document.getElementById("phone");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const confirmPasswordInput = document.getElementById("confirmPassword");

function showMessage(text, type = "error") {
  if (!message) return;

  message.textContent = text;
  message.style.color =
    type === "success" ? "#087f55" : "#dc2626";
}

function setLoading(loading, text) {
  if (!registerBtn) return;

  registerBtn.disabled = loading;
  registerBtn.textContent = loading
    ? "Please wait..."
    : text || "Create Account →";
}

// ==========================================
// REGISTER
// ==========================================

if (form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (registerBtn.disabled) return;

    const country = countryInput.value.trim();
    const name = nameInput.value.trim();
    const nrc = nrcInput.value.trim();
    const phone = phoneInput.value.trim();
    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    if (!["Thailand", "Myanmar"].includes(country)) {
      showMessage("Please select a valid country.");
      return;
    }

    if (name.length < 2) {
      showMessage("Please enter your full name.");
      return;
    }

    if (!nrc) {
      showMessage("Please enter your NRC or National ID.");
      return;
    }

    if (phone.length < 6) {
      showMessage("Please enter a valid phone number.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showMessage("Please enter a valid email address.");
      return;
    }

    if (password.length < 6) {
      showMessage("Password must contain at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      showMessage("Passwords do not match.");
      return;
    }

    setLoading(true);
    showMessage("Setting up your MYZEN MONEY account...", "success");

    let user = null;
    let registrationStep = "Starting registration";

    try {
      // 1. CREATE ACCOUNT OR RECOVER EXISTING ACCOUNT

      try {
        const credential = await createUserWithEmailAndPassword(
          auth,
          email,
          password
        );

        user = credential.user;

      } catch (createError) {
        if (createError.code !== "auth/email-already-in-use") {
          throw createError;
        }

        showMessage(
          "Existing account found. Checking your account...",
          "success"
        );

        const credential = await signInWithEmailAndPassword(
          auth,
          email,
          password
        );

        user = credential.user;
      }

      // 2. CHECK EXISTING PROFILE

      const userRef = doc(db, "users", user.uid);

      registrationStep = "Checking existing profile (getDoc)";

      const profileSnapshot = await getDoc(userRef);

      if (profileSnapshot.exists()) {
        await signOut(auth);

        showMessage(
          "Your account profile already exists. Please use Login.",
          "success"
        );

        setLoading(false);
        return;
      }

      // 3. UPDATE DISPLAY NAME

      if (!user.displayName) {
        await updateProfile(user, {
          displayName: name
        });
      }

      // 4. CREATE PROFILE DATA

      const userProfile = {
        uid: user.uid,
        name: name,
        email: user.email,
        country: country,
        nrc: nrc,
        phone: phone,
        balance: 0,
        status: "unverified",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      // 5. FIREBASE AUTH DIAGNOSTIC

      registrationStep = "Checking Firebase Auth Token";

      const tokenResult = await getIdTokenResult(user, true);

      console.log("MYZEN REGISTER DIAGNOSTIC", {
        authUserExists: !!auth.currentUser,
        currentUserMatches: auth.currentUser?.uid === user.uid,
        profileUidMatches: userProfile.uid === user.uid,
        documentIdMatches: userRef.id === user.uid,
        emailIsString: typeof userProfile.email === "string",
        statusIsCorrect: userProfile.status === "unverified",
        balanceIsCorrect: userProfile.balance === 0,
        tokenHasEmail: typeof tokenResult.claims.email === "string",
        emailClaimMatches:
          userProfile.email === tokenResult.claims.email,
        emailVerified:
          tokenResult.claims.email_verified === true
      });

      // 6. CREATE FIRESTORE PROFILE

      registrationStep = "Creating user profile (setDoc)";

      await setDoc(userRef, userProfile);

      // 7. EMAIL VERIFICATION

      if (user.emailVerified) {
        await reload(user);
        await getIdToken(user, true);

        registrationStep = "Updating profile status (updateDoc)";

        await updateDoc(userRef, {
          status: "pending",
          updatedAt: serverTimestamp()
        });

        showMessage(
          "Email verified. Your account is waiting for Admin approval.",
          "success"
        );

        setTimeout(() => {
          window.location.href = "pending.html";
        }, 2000);

      } else {
        const actionCodeSettings = {
          url: "https://www.myzenmoney.app/verify-email.html",
          handleCodeInApp: true
        };

        await sendEmailVerification(user, actionCodeSettings);

        showMessage(
          "Verification email sent. Please check your Gmail and click the verification link. Keep this browser open.",
          "success"
        );

        form.reset();
        setLoading(true, "Verification Email Sent");
      }

    } catch (error) {
      console.error("REGISTRATION / PROFILE ERROR:", error);

      console.error("REGISTRATION ERROR DETAILS:", {
        step: registrationStep,
        code: error.code || "unknown",
        message: error.message || "Unknown error"
      });

      if (auth.currentUser) {
        try {
          await signOut(auth);
        } catch (signOutError) {
          console.error("SIGN OUT ERROR:", signOutError);
        }
      }

      const errors = {
        "auth/invalid-email":
          "Invalid email address.",

        "auth/email-already-in-use":
          "This email is already registered.",

        "auth/weak-password":
          "Password must contain at least 6 characters.",

        "auth/invalid-credential":
          "Existing account found, but password is incorrect.",

        "auth/wrong-password":
          "Incorrect password.",

        "auth/too-many-requests":
          "Too many attempts. Please try again later.",

        "auth/network-request-failed":
          "Network error. Check your internet connection.",

        "permission-denied":
          "Firestore permission denied. Please check Firestore Rules.",

        "unavailable":
          "Firestore is temporarily unavailable. Please try again."
      };

      showMessage(
        "Failed at: " +
        registrationStep +
        " | " +
        (error.code || "unknown") +
        " | " +
        (errors[error.code] || error.message || "Unknown error")
      );

      setLoading(false);
    }
  });
}

// ==========================================
// PASSWORD VISIBILITY
// ==========================================

window.togglePassword = function (id, button) {
  const input = document.getElementById(id);

  if (!input) return;

  if (input.type === "password") {
    input.type = "text";
    button.textContent = "HIDE";
  } else {
    input.type = "password";
    button.textContent = "SHOW";
  }
};
