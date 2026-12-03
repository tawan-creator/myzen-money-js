

import { auth, db, API_BASE_URL } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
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
const confirmPasswordInput =
  document.getElementById("confirmPassword");

// ==========================================
// MESSAGE
// ==========================================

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
// ERROR MESSAGES
// ==========================================

function getErrorMessage(error) {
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

    "auth/operation-not-allowed":
      "Email and password registration is not enabled.",

    "permission-denied":
      "Firestore permission denied. Please check Firestore Rules.",

    "unavailable":
      "Firestore is temporarily unavailable. Please try again."
  };

  return errors[error.code] ||
    error.message ||
    "Unknown error.";
}

// ==========================================
// REGISTER
// ==========================================

if (form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (registerBtn?.disabled) return;

    const country = countryInput?.value.trim() || "";
    const name = nameInput?.value.trim() || "";
    const nrc = nrcInput?.value.trim() || "";
    const phone = phoneInput?.value.trim() || "";
    const email =
      emailInput?.value.trim().toLowerCase() || "";

    const password = passwordInput?.value || "";
    const confirmPassword =
      confirmPasswordInput?.value || "";

    // ======================================
    // VALIDATION
    // ======================================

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
    showMessage(
      "Setting up your MYZEN MONEY account...",
      "success"
    );

    let user = null;
    let registrationStep = "Starting registration";

    try {

      // ====================================
      // 1. CREATE ACCOUNT OR RECOVER ACCOUNT
      // ====================================

      registrationStep = "Creating Firebase Authentication account";

      try {
        const credential =
          await createUserWithEmailAndPassword(
            auth,
            email,
            password
          );

        user = credential.user;

      } catch (createError) {

        if (
          createError.code !==
          "auth/email-already-in-use"
        ) {
          throw createError;
        }

        showMessage(
          "Existing account found. Checking your account...",
          "success"
        );

        registrationStep =
          "Signing in to existing account";

        const credential =
          await signInWithEmailAndPassword(
            auth,
            email,
            password
          );

        user = credential.user;
      }

      if (!user || !auth.currentUser) {
        throw new Error(
          "Firebase Authentication user is unavailable."
        );
      }

      // ====================================
      // 2. CHECK EXISTING PROFILE
      // ====================================

      const userRef = doc(db, "users", user.uid);

      registrationStep =
        "Checking existing profile (getDoc)";

      const profileSnapshot = await getDoc(userRef);

      const existingProfileData = profileSnapshot.exists() ? profileSnapshot.data() : {};

      const existingProfileKeys = Object.keys(existingProfileData).sort();

      const recoveringPresenceOnlyProfile =
        profileSnapshot.exists() &&
        existingProfileKeys.length === 1 &&
        existingProfileKeys[0] === "lastSeenAt";

      if (profileSnapshot.exists() && !recoveringPresenceOnlyProfile) {
        await signOut(auth);
        showMessage(
          "Your account profile already exists. Please use Login.",
          "success"
        );
        setLoading(false);
        return;
      }

      console.log("MYZEN PROFILE RECOVERY:", recoveringPresenceOnlyProfile);
      // ====================================
      // 3. UPDATE DISPLAY NAME
      // ====================================

      registrationStep =
        "Updating Firebase display name";

      if (!user.displayName) {
        await updateProfile(user, {
          displayName: name
        });
      }

      // ====================================
      // 4. REFRESH AUTH TOKEN
      // ====================================

      registrationStep =
        "Refreshing Firebase Auth token";

      await reload(user);
      await getIdToken(user, true);

      const tokenResult =
        await getIdTokenResult(user, true);

      // ====================================
      // 5. CREATE USER PROFILE DATA
      // ====================================

      const profileEmail =
        user.email?.toLowerCase() || email;

      const userProfile = {
        uid: user.uid,
        name: name,
        email: profileEmail,
        country: country,
        nrc: nrc,
        phone: phone,
        balance: 0,
        status: "unverified",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      // ====================================
      // 6. REGISTRATION DIAGNOSTIC
      // ====================================

      const diagnostic = {
        authUserExists: !!auth.currentUser,

        currentUserMatches:
          auth.currentUser?.uid === user.uid,

        profileUidMatches:
          userProfile.uid === user.uid,

        documentIdMatches:
          userRef.id === user.uid,

        emailIsString:
          typeof userProfile.email === "string",

        statusIsCorrect:
          userProfile.status === "unverified",

        balanceIsCorrect:
          userProfile.balance === 0,

        tokenHasEmail:
          typeof tokenResult.claims.email === "string",

        emailClaimMatches:
          userProfile.email ===
          tokenResult.claims.email?.toLowerCase(),

        emailVerified:
          tokenResult.claims.email_verified === true,

        authEmail:
          user.email,

        profileEmail:
          userProfile.email,

        tokenEmail:
          tokenResult.claims.email || null,

        tokenEmailVerified:
          tokenResult.claims.email_verified
      };

      console.log(
        "MYZEN REGISTER DIAGNOSTIC:\n" +
        JSON.stringify(diagnostic, null, 2)
      );

      // ====================================
      // 7. VALIDATE BEFORE FIRESTORE CREATE
      // ====================================

      registrationStep =
        "Validating registration data";

      if (
        !diagnostic.authUserExists ||
        !diagnostic.currentUserMatches ||
        !diagnostic.profileUidMatches ||
        !diagnostic.documentIdMatches ||
        !diagnostic.emailIsString ||
        !diagnostic.statusIsCorrect ||
        !diagnostic.balanceIsCorrect ||
        !diagnostic.tokenHasEmail ||
        !diagnostic.emailClaimMatches
      ) {
        throw new Error(
          "Registration diagnostic validation failed. Check MYZEN REGISTER DIAGNOSTIC."
        );
      }

      // ====================================
      // 8. CREATE FIRESTORE PROFILE
      // ====================================

      registrationStep =
        "Creating user profile (setDoc)";

      await setDoc(userRef, userProfile, { merge: true });

      console.log(
        "MYZEN PROFILE CREATED SUCCESSFULLY:",
        user.uid
      );

      // ====================================
      // 9. EMAIL VERIFICATION
      // ====================================

      registrationStep = "Sending 6-digit email OTP";

      if (user.emailVerified) {
        await reload(user);
        await getIdToken(user, true);

        await updateDoc(userRef, {
          status: "pending",
          updatedAt: serverTimestamp()
        });

        showMessage(
          "Email already verified. Your account is waiting for Admin approval.",
          "success"
        );

        setTimeout(() => {
          window.location.replace("pending.html");
        }, 1500);

      } else {
        const token = await getIdToken(user, true);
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
          const error = new Error(result.message || "Unable to send verification code.");
          error.code = result.code || `HTTP_${response.status}`;
          throw error;
        }

        showMessage(
          "A 6-digit verification code has been sent to your email.",
          "success"
        );

        form.reset();
        setTimeout(() => {
          window.location.replace("verify-email.html");
        }, 900);
      }

    } catch (error) {

      // ====================================
      // 10. ERROR DIAGNOSTIC
      // ====================================

      console.error(
        "REGISTRATION / PROFILE ERROR:",
        error
      );

      console.error(
        "REGISTRATION ERROR DETAILS:",
        {
          step: registrationStep,
          code: error.code || "unknown",
          message: error.message || "Unknown error",
          currentUserExists: !!auth.currentUser,
          currentUserUid:
            auth.currentUser?.uid || null
        }
      );

      // Do not delete Firebase Authentication account.
      // User can retry profile setup with the same account.

      if (auth.currentUser) {
        try {
          await signOut(auth);
        } catch (signOutError) {
          console.error(
            "SIGN OUT ERROR:",
            signOutError
          );
        }
      }

      showMessage(
        "Failed at: " +
        registrationStep +
        " | " +
        (error.code || "unknown") +
        " | " +
        getErrorMessage(error)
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

  if (!input || !button) return;

  if (input.type === "password") {
    input.type = "text";
    button.textContent = "HIDE";
  } else {
    input.type = "password";
    button.textContent = "SHOW";
  }
};

