
"use strict";

import { auth } from "./firebase.js";

import {
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

const emailInput = document.getElementById("email");
const forgotBtn = document.getElementById("forgotPasswordBtn");
const message = document.getElementById("forgotMessage");

function showMessage(text, color = "#087f75") {
  message.textContent = text;
  message.style.color = color;
}

forgotBtn.addEventListener("click", async () => {
  const email = emailInput.value.trim();

  if (!email) {
    emailInput.focus();
    showMessage("Please enter your email address.", "#dc3545");
    return;
  }

  if (!emailInput.checkValidity()) {
    emailInput.focus();
    showMessage("Please enter a valid email address.", "#dc3545");
    return;
  }

  forgotBtn.disabled = true;
  forgotBtn.textContent = "Sending...";

  showMessage("");

  try {
    await sendPasswordResetEmail(auth, email);

    showMessage(
      "Password reset email sent. Please check your inbox and spam folder.",
      "#087f75"
    );

  } catch (error) {
    console.error("FORGOT PASSWORD ERROR:", error);

    let errorMessage =
      "Unable to send reset email. Please try again.";

    switch (error.code) {
      case "auth/invalid-email":
        errorMessage = "Invalid email address.";
        break;

      case "auth/user-not-found":
        errorMessage = "No account found with this email address.";
        break;

      case "auth/too-many-requests":
        errorMessage = "Too many attempts. Please try again later.";
        break;

      case "auth/network-request-failed":
        errorMessage =
          "Network error. Please check your internet connection.";
        break;

      case "auth/operation-not-allowed":
        errorMessage =
          "Password reset is not enabled in Firebase.";
        break;
    }

    showMessage(errorMessage, "#dc3545");

  } finally {
    forgotBtn.disabled = false;
    forgotBtn.textContent = "Forgot Password?";
  }
});
