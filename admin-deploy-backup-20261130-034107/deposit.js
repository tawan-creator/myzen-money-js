
import { auth, db } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const API_BASE_URL = "https://myzen-money-js.onrender.com";

const $ = (id) => document.getElementById(id);

const els = {
  logout: $("logoutBtn"),
  balance: $("currentBalance"),
  country: $("accountCountry"),
  method: $("paymentMethod"),
  paymentInfo: $("paymentInformation"),
  form: $("depositForm"),
  amount: $("depositAmount"),
  note: $("depositNote"),
  proof: $("proofFile"),
  preview: $("proofPreview"),
  submit: $("depositBtn"),
  message: $("depositMessage")
};

let currentUser = null;
let currentMethods = [];
let previewUrl = null;

function showMessage(message, type = "") {
  els.message.textContent = message;
  els.message.className = `message ${type}`;
}

function money(value, currency = "THB") {
  const number = Number(value || 0);

  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: currency === "THB" ? 2 : 0,
    maximumFractionDigits: currency === "THB" ? 2 : 0
  }).format(number) + " " + currency;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function safeImageUrl(value) {
  try {
    const url = new URL(String(value || ""));

    if (url.protocol === "https:" || url.protocol === "http:") {
      return url.href;
    }
  } catch {
    // Invalid image URL.
  }

  return "";
}

async function getToken() {
  if (!currentUser) {
    throw new Error("Please sign in again.");
  }

  return currentUser.getIdToken();
}

async function apiRequest(endpoint, options = {}) {
  const token = await getToken();

  const headers = {
    Authorization: `Bearer ${token}`,
    ...(options.headers || {})
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers
  });

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error("The server returned an invalid response.");
  }

  if (!response.ok || data.success === false) {
    throw new Error(
      data.message || `Request failed (${response.status}).`
    );
  }

  return data;
}

/* LOAD USER PROFILE */

async function loadProfile() {
  const snapshot = await getDoc(
    doc(db, "users", currentUser.uid)
  );

  if (!snapshot.exists()) {
    throw new Error("Your user profile was not found.");
  }

  const profile = snapshot.data();

  const country = profile.country ||
    profile.accountCountry ||
    profile.selectedCountry ||
    "Thailand";

  const currency = profile.currency ||
    (String(country).toLowerCase().includes("myanmar")
      ? "MMK"
      : "THB");

  const balance = Number(profile.balance || 0);

  els.country.textContent = `${country} - ${currency}`;
  els.balance.textContent = money(balance, currency);
}

/* PAYMENT INFORMATION - QR CODE */

function renderPaymentInformation(method) {
  if (!method) {
    els.paymentInfo.textContent =
      "Select a payment method to view QR code.";
    return;
  }

  const qrUrl = safeImageUrl(method.qrUrl);

  if (!qrUrl) {
    els.paymentInfo.textContent =
      "QR code is not available for this payment method.";
    return;
  }

  els.paymentInfo.innerHTML = `
    <div style="
      margin:10px 0;
      padding:15px;
      text-align:center;
      background:#fff;
      border-radius:12px;
    ">
      <img
        id="paymentQrCode"
        src="${escapeHTML(qrUrl)}"
        alt="MYZEN MONEY Payment QR Code"
        style="
          display:block;
          width:100%;
          max-width:280px;
          height:auto;
          margin:auto;
          object-fit:contain;
        "
      >

      <button
        id="downloadQrCode"
        class="primary"
        type="button"
        style="margin-top:15px;width:100%;"
      >
        DOWNLOAD QR CODE
      </button>
    </div>
  `;

  const downloadButton = $("downloadQrCode");

  /* QR DOWNLOAD - BLOB BASED */

  downloadButton.addEventListener("click", async () => {
    if (downloadButton.disabled) return;

    downloadButton.disabled = true;
    downloadButton.textContent = "Preparing download...";

    try {
      const response = await fetch(qrUrl);

      if (!response.ok) {
        throw new Error("QR image could not be loaded.");
      }

      const blob = await response.blob();

      if (!blob.type.startsWith("image/")) {
        throw new Error("Invalid QR image.");
      }

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = objectUrl;
      link.download = "MYZEN-MONEY-QR.png";

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);

      downloadButton.textContent = "DOWNLOAD STARTED";

    } catch (error) {
      console.error("QR DOWNLOAD ERROR:", error);
      window.open(qrUrl, "_blank", "noopener");
      downloadButton.textContent = "OPENED QR IMAGE";
    }

    setTimeout(() => {
      downloadButton.disabled = false;
      downloadButton.textContent = "DOWNLOAD QR CODE";
    }, 2500);
  });
}

/* LOAD PAYMENT METHODS */

async function loadPaymentMethods() {
  const data = await apiRequest("/api/deposit/methods");

  currentMethods = Array.isArray(data.methods)
    ? data.methods
    : [];

  els.method.innerHTML =
    '<option value="">Select payment method</option>';

  if (!currentMethods.length) {
    els.method.innerHTML =
      '<option value="">No payment methods available</option>';

    renderPaymentInformation(null);
    return;
  }

  for (const method of currentMethods) {
    const option = document.createElement("option");

    option.value = method.id;
    option.textContent = method.name;

    els.method.appendChild(option);
  }

  els.method.value = "";
  renderPaymentInformation(null);
}

/* PAYMENT METHOD SELECTION */

els.method.addEventListener("change", () => {
  const method = currentMethods.find(
    (item) => item.id === els.method.value
  );

  renderPaymentInformation(method || null);
});

/* SCREENSHOT PREVIEW */

els.proof.addEventListener("change", () => {
  const file = els.proof.files?.[0];

  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  }

  if (!file) {
    els.preview.removeAttribute("src");
    els.preview.style.display = "none";
    return;
  }

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(file.type)) {
    els.proof.value = "";
    els.preview.style.display = "none";

    showMessage(
      "Please choose a JPG, PNG, or WEBP image.",
      "error"
    );

    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    els.proof.value = "";
    els.preview.style.display = "none";

    showMessage(
      "Image must be 5 MB or smaller.",
      "error"
    );

    return;
  }

  previewUrl = URL.createObjectURL(file);

  els.preview.src = previewUrl;
  els.preview.style.display = "block";

  showMessage("");
});

/* SUBMIT DEPOSIT */

els.form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!currentUser) {
    showMessage("Please sign in again.", "error");
    return;
  }

  const amount = Number(els.amount.value);
  const methodId = els.method.value;
  const proof = els.proof.files?.[0];

  if (!Number.isFinite(amount) || amount <= 0) {
    showMessage("Enter a valid deposit amount.", "error");
    return;
  }

  if (!methodId) {
    showMessage("Please select a payment method.", "error");
    return;
  }

  if (!proof) {
    showMessage(
      "Please upload your payment screenshot.",
      "error"
    );
    return;
  }

  if (proof.size > 5 * 1024 * 1024) {
    showMessage(
      "Screenshot must be 5 MB or smaller.",
      "error"
    );
    return;
  }

  const transactionId =
    "MZDEP-" +
    Date.now() +
    "-" +
    Math.random().toString(36).slice(2, 8).toUpperCase();

  const formData = new FormData();

  formData.append("amount", String(amount));
  formData.append("methodId", methodId);
  formData.append("transactionId", transactionId);
  formData.append("note", els.note.value.trim());
  formData.append("proof", proof);

  els.submit.disabled = true;
  els.submit.textContent = "Submitting...";

  showMessage(
    "Uploading screenshot and submitting your request..."
  );

  try {
    const result = await apiRequest("/api/deposits", {
      method: "POST",
      body: formData
    });

    showMessage(
      result.message ||
      "Deposit request submitted. Please wait for Admin verification.",
      "success"
    );

    els.form.reset();

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = null;
    }

    els.preview.removeAttribute("src");
    els.preview.style.display = "none";

    await loadProfile();
  } catch (error) {
    console.error("Deposit submission error:", error);

    showMessage(
      error.message || "Unable to submit deposit request.",
      "error"
    );
  } finally {
    els.submit.disabled = false;
    els.submit.textContent = "SUBMIT DEPOSIT REQUEST";
  }
});

/* LOGOUT */

els.logout.addEventListener("click", async () => {
  try {
    await signOut(auth);
    window.location.href = "login.html";
  } catch (error) {
    console.error("Logout error:", error);

    alert("Unable to log out. Please try again.");
  }
});

/* AUTHENTICATION AND INITIALIZATION */

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "login.html";
    return;
  }

  currentUser = user;

  try {
    await loadProfile();
    await loadPaymentMethods();
  } catch (error) {
    console.error(
      "Deposit page initialization error:",
      error
    );

    showMessage(
      error.message || "Unable to load deposit information.",
      "error"
    );
  }
});

