
import { auth } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

const API_BASE_URL = "https://myzen-money-js.onrender.com";
const ADMIN_EMAIL = "tharwaiphyol@gmail.com";

const $ = (id) => document.getElementById(id);

const els = {
  message: $("adminMessage"),
  dashboard: $("dashboard"),
  logout: $("logoutBtn"),

  refresh: $("refreshDeposits"),
  refreshMethods: $("refreshMethods"),
  deposits: $("depositList"),

  refreshInternationalTransfers: $("refreshInternationalTransfers"),
  internationalTransfers: $("internationalTransferList"),
  internationalTransferMessage: $("internationalTransferMessage"),
  refreshCryptoDeposits: $("refreshCryptoDeposits"),
  cryptoDeposits: $("cryptoDepositList"),
  cryptoDepositMessage: $("cryptoDepositMessage"),

  refreshWithdrawals: $("refreshWithdrawals"),
  withdrawals: $("withdrawalList"),
  withdrawalMessage: $("withdrawalMessage"),

  methodForm: $("methodForm"),
  methodId: $("methodId"),
  country: $("methodCountry"),
  currency: $("methodCurrency"),
  name: $("methodName"),
  bank: $("methodBank"),
  accountName: $("methodAccountName"),
  accountNumber: $("methodAccountNumber"),
  instructions: $("methodInstructions"),
  enabled: $("methodEnabled"),
  saveMethod: $("saveMethodBtn"),
  cancelEdit: $("cancelEditBtn"),
  methodMessage: $("methodMessage"),
  methods: $("methodList"),

  qrFile: $("methodQrFile"),
  qrPreview: $("methodQrPreview"),
  uploadQr: $("uploadQrBtn"),
  qrMessage: $("qrMessage"),

  refreshRates: $("refreshRates"),
  thbToMmk: $("thbToMmk"),
  mmkToThb: $("mmkToThb"),
  saveThbRate: $("saveThbRate"),
  saveMmkRate: $("saveMmkRate"),
  thbRateCurrent: $("thbRateCurrent"),
  mmkRateCurrent: $("mmkRateCurrent"),
  rateMessage: $("rateMessage"),

  statTotal: $("statTotal"),
  statPending: $("statPending"),
  statApproved: $("statApproved"),
  statMethods: $("statMethods"),

  refreshUsers: $("refreshUsers"),
  userSearch: $("userSearch"),
  userList: $("userList"),
  userMessage: $("userMessage"),
  statTotalUsers: $("statTotalUsers"),
  statActiveUsers: $("statActiveUsers"),
  statApprovedUsers: $("statApprovedUsers"),
  statPendingUsers: $("statPendingUsers")
};

let currentUser = null;
let configuredMethods = [];
let depositRecords = [];
let internationalTransferRecords = [];
let withdrawalRecords = [];
let userRecords = [];
let currentQrPreviewUrl = null;
let authReady = false;

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function setMessage(element, message, type = "") {
  if (!element) return;

  element.textContent = message;
  element.className = `message ${type}`;
}

function setAdminMessage(message, type = "") {
  setMessage(els.message, message, type);
}

function setMethodMessage(message, type = "") {
  setMessage(els.methodMessage, message, type);
}

function setQrMessage(message, type = "") {
  setMessage(els.qrMessage, message, type);
}

function setRateMessage(message, type = "") {
  setMessage(els.rateMessage, message, type);
}

function setTransferMessage(message, type = "") {
  setMessage(els.internationalTransferMessage, message, type);
}
function setCryptoDepositMessage(message, type = "") {
  setMessage(els.cryptoDepositMessage, message, type);
}

function setUserMessage(message, type = "") {
  setMessage(els.userMessage, message, type);
}

function formatDate(value) {
  if (!value) return "Date unavailable";

  let date;

  if (typeof value === "string" || typeof value === "number") {
    date = new Date(value);
  } else if (typeof value.toDate === "function") {
    date = value.toDate();
  } else if (typeof value.seconds === "number") {
    date = new Date(value.seconds * 1000);
  } else {
    return "Date unavailable";
  }

  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString();
}

function formatMoney(value, currency = "THB") {
  const amount = Number(value || 0);

  if (!Number.isFinite(amount)) return `0 ${currency}`;

  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: currency === "THB" ? 2 : 0,
    maximumFractionDigits: currency === "THB" ? 2 : 0
  }).format(amount) + " " + currency;
}

function getStatus(value) {
  const status = String(value || "pending").toLowerCase();

  return ["approved", "pending", "rejected"].includes(status)
    ? status
    : "unknown";
}

async function apiRequest(endpoint, options = {}) {
  if (!currentUser) {
    throw new Error("Please sign in.");
  }

  const token = await currentUser.getIdToken();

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
    throw new Error("Server returned an invalid response.");
  }

  if (!response.ok || data.success === false) {
    throw new Error(
      data.message || `Request failed (${response.status}).`
    );
  }

  return data;
}

/* =====================================
   DASHBOARD STATISTICS
===================================== */

function updateStats() {
  const total = depositRecords.length;

  const pending = depositRecords.filter(
    item => String(item.status || "pending").toLowerCase() === "pending"
  ).length;

  const approved = depositRecords.filter(
    item => String(item.status || "").toLowerCase() === "approved"
  ).length;

  const activeMethods = configuredMethods.filter(
    method => method.enabled === true
  ).length;

  if (els.statTotal) els.statTotal.textContent = total;
  if (els.statPending) els.statPending.textContent = pending;
  if (els.statApproved) els.statApproved.textContent = approved;
  if (els.statMethods) els.statMethods.textContent = activeMethods;
}

function updateUserStats(stats = {}) {
  const approved = userRecords.filter(
    user => String(user.status || "").toLowerCase() === "approved"
  ).length;

  const pending = userRecords.filter(
    user => String(user.status || "").toLowerCase() === "pending"
  ).length;

  if (els.statTotalUsers) {
    els.statTotalUsers.textContent =
      Number(stats.totalUsers ?? userRecords.length);
  }

  if (els.statActiveUsers) {
    els.statActiveUsers.textContent =
      Number(stats.activeUsers ?? 0);
  }

  if (els.statApprovedUsers) {
    els.statApprovedUsers.textContent =
      Number(stats.approvedUsers ?? approved);
  }

  if (els.statPendingUsers) {
    els.statPendingUsers.textContent =
      Number(stats.pendingUsers ?? pending);
  }
}

/* =====================================
   USER MANAGEMENT
===================================== */

function renderUsers() {
  if (!els.userList) return;

  const search = String(
    els.userSearch?.value || ""
  ).trim().toLowerCase();

  const filtered = userRecords.filter(user => {
    const name = String(user.name || "").toLowerCase();
    const email = String(user.email || "").toLowerCase();
    const uid = String(user.uid || "").toLowerCase();

    return (
      name.includes(search) ||
      email.includes(search) ||
      uid.includes(search)
    );
  });

  if (!filtered.length) {
    els.userList.innerHTML = search
      ? '<div class="empty">No matching users found.</div>'
      : '<div class="empty">No registered users found.</div>';
    return;
  }

  els.userList.innerHTML = filtered.map(user => {
    const status = getStatus(user.status);
    const online = user.online === true;

    return `
      <article class="user-item">

        <div class="method-row">
          <h3>${escapeHTML(user.name || "Unnamed User")}</h3>

          <span class="status ${status}">
            ${status}
          </span>
        </div>

        <p>
          <strong>Email:</strong>
          ${escapeHTML(user.email || "-")}
        </p>

        <p>
          <strong>UID:</strong>
          ${escapeHTML(user.uid || "-")}
        </p>

        <p>
          <strong>Account Status:</strong>
          ${status}
        </p>

        <p>
          <strong>Online Status:</strong>
          <span class="status ${online ? "user-online" : "user-offline"}">
            ${online ? "Online" : "Offline"}
          </span>
        </p>

        <p>
          <strong>Registered:</strong>
          ${escapeHTML(formatDate(user.createdAt))}
        </p>

        <p>
          <strong>Last Sign In:</strong>
          ${escapeHTML(formatDate(user.lastSignInTime))}
        </p>

        ${status === "pending" ? `
          <div class="actions">
            <button
              class="success user-approve-btn"
              type="button"
              data-uid="${escapeHTML(user.uid)}">
              ✓ Approve User
            </button>
          </div>
        ` : ""}

      </article>
    `;
  }).join("");
}

async function loadUsers() {
  if (!els.userList) return;

  els.userList.textContent = "Loading registered users...";
  setUserMessage("Loading user records...");

  try {
    const data = await apiRequest("/api/admin/users");

    userRecords = Array.isArray(data.users)
      ? data.users
      : [];

    updateUserStats(data.stats || {});
    renderUsers();

    setUserMessage(
      `${userRecords.length} user record(s) loaded.`,
      "ok"
    );

  } catch (error) {
    els.userList.innerHTML = `
      <div class="message error">
        ${escapeHTML(error.message)}
      </div>
    `;

    setUserMessage(
      `Unable to load users: ${error.message}`,
      "error"
    );

    throw error;
  }
}

async function approveUser(uid, button) {
  const user = userRecords.find(item => item.uid === uid);

  if (!user) {
    alert("User not found.");
    return;
  }

  if (String(user.status || "").toLowerCase() !== "pending") {
    alert("This user is not pending approval.");
    return;
  }

  const confirmed = confirm(
    `Approve this account?\n\n` +
    `Name: ${user.name || "-"}\n` +
    `Email: ${user.email || "-"}\n\n` +
    `This will allow the user to access approved wallet features.`
  );

  if (!confirmed) return;

  button.disabled = true;
  button.textContent = "Approving...";

  try {
    const data = await apiRequest(
      `/api/admin/users/${encodeURIComponent(uid)}/approve`,
      { method: "POST" }
    );

    setUserMessage(
      data.message || "User approved successfully.",
      "ok"
    );

    await loadUsers();

  } catch (error) {
    setUserMessage(
      `Unable to approve user: ${error.message}`,
      "error"
    );

    button.disabled = false;
    button.textContent = "✓ Approve User";
  }
}

/* =====================================
   DEPOSIT MANAGEMENT
===================================== */

async function loadDeposits() {
  if (!els.deposits) return;

  els.deposits.textContent = "Loading deposit requests...";

  try {
    const data = await apiRequest("/api/admin/deposits");

    depositRecords = Array.isArray(data.deposits)
      ? data.deposits
      : [];
    renderDailyAnalytics();

    if (!depositRecords.length) {
      els.deposits.innerHTML =
        '<div class="empty">No deposit requests found.</div>';
    } else {
      els.deposits.innerHTML = depositRecords.map(item => {
        const id = escapeHTML(item.id);
        const status = getStatus(item.status);

        return `
          <article class="deposit-item">

            <div class="method-row">
              <h3>Deposit ${id}</h3>

              <span class="status ${status}">
                ${status}
              </span>
            </div>

            <p><strong>User ID:</strong>
              ${escapeHTML(item.uid || "-")}
            </p>

            <p><strong>Amount:</strong>
              ${escapeHTML(formatMoney(item.amount, item.currency || "THB"))}
            </p>

            <p><strong>Payment Method:</strong>
              ${escapeHTML(item.methodName || "-")}
            </p>

            <p><strong>Transaction Reference:</strong>
              ${escapeHTML(item.transactionId || "-")}
            </p>

            <p><strong>Submitted:</strong>
              ${escapeHTML(formatDate(item.createdAt))}
            </p>

            ${item.note ? `
              <p><strong>Note:</strong>
                ${escapeHTML(item.note)}
              </p>
            ` : ""}

            <div class="actions">

              <button
                class="secondary proof-btn"
                type="button"
                data-id="${id}">
                View Payment Proof
              </button>

              ${status === "pending" ? `
                <button
                  class="success approve-btn"
                  type="button"
                  data-id="${id}">
                  Approve
                </button>

                <button
                  class="danger reject-btn"
                  type="button"
                  data-id="${id}">
                  Reject
                </button>
              ` : ""}

            </div>

            <div class="proof-container" id="proof-${id}"></div>
            <div class="message" id="deposit-message-${id}"></div>

          </article>
        `;
      }).join("");
    }

    updateStats();

  } catch (error) {
    els.deposits.innerHTML = `
      <div class="message error">
        ${escapeHTML(error.message)}
      </div>
    `;

    updateStats();
    throw error;
  }
}

async function viewProof(id, button) {
  button.disabled = true;
  button.textContent = "Loading...";

  try {
    const data = await apiRequest(
      `/api/admin/deposits/${encodeURIComponent(id)}/proof`
    );

    const proofUrl =
      data.url ||
      data.proofUrl ||
      data.secureUrl ||
      data.downloadUrl;

    if (!proofUrl) {
      throw new Error("The server did not return a proof image URL.");
    }

    const container = $(`proof-${id}`);

    if (!container) {
      throw new Error("Proof container not found.");
    }

    const safeUrl = escapeHTML(proofUrl);

    container.innerHTML = `
      <p><strong>Payment Screenshot</strong></p>

      <a
        href="${safeUrl}"
        target="_blank"
        rel="noopener noreferrer">
        Open full-size screenshot
      </a>

      <img
        class="proof-image"
        src="${safeUrl}"
        alt="Payment proof">
    `;

  } catch (error) {
    setMessage(
      $(`deposit-message-${id}`),
      error.message,
      "error"
    );
  } finally {
    button.disabled = false;
    button.textContent = "View Payment Proof";
  }
}

async function approveDeposit(id, button) {
  const confirmed = confirm(
    "Have you verified that the money was actually received?\n\n" +
    "Approving this deposit will credit the user's wallet."
  );

  if (!confirmed) return;

  button.disabled = true;
  button.textContent = "Approving...";

  try {
    const data = await apiRequest(
      `/api/admin/deposits/${encodeURIComponent(id)}/approve`,
      { method: "POST" }
    );

    setMessage(
      $(`deposit-message-${id}`),
      data.message || "Deposit approved.",
      "ok"
    );

    await loadDeposits();

  } catch (error) {
    setMessage(
      $(`deposit-message-${id}`),
      error.message,
      "error"
    );

    button.disabled = false;
    button.textContent = "Approve";
  }
}

async function rejectDeposit(id, button) {
  const reason = prompt("Enter the rejection reason:");

  if (reason === null) return;

  if (!reason.trim()) {
    alert("Please enter a rejection reason.");
    return;
  }

  button.disabled = true;
  button.textContent = "Rejecting...";

  try {
    const data = await apiRequest(
      `/api/admin/deposits/${encodeURIComponent(id)}/reject`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() })
      }
    );

    setMessage(
      $(`deposit-message-${id}`),
      data.message || "Deposit rejected.",
      "ok"
    );

    await loadDeposits();

  } catch (error) {
    setMessage(
      $(`deposit-message-${id}`),
      error.message,
      "error"
    );

    button.disabled = false;
    button.textContent = "Reject";
  }
}

/* =====================================
   INTERNATIONAL TRANSFERS
===================================== */

async function loadInternationalTransfers() {
  if (!els.internationalTransfers) return;

  els.internationalTransfers.textContent =
    "Loading international transfers...";

  try {
    const data = await apiRequest(
      "/api/admin/international-transfers"
    );

    internationalTransferRecords = Array.isArray(data.transfers)
      ? data.transfers
      : [];
    renderDailyAnalytics();

    if (!internationalTransferRecords.length) {
      els.internationalTransfers.innerHTML = `
        <div class="empty">
          No international transfer requests found.
        </div>
      `;

      setTransferMessage("Transfer list loaded.", "ok");
      return;
    }

    els.internationalTransfers.innerHTML =
      internationalTransferRecords.map(item => {
        const id = escapeHTML(item.id);
        const status = getStatus(item.status);

        const sendCurrency = item.sendCurrency || "THB";
        const receiveCurrency = item.receiveCurrency || "MMK";

        return `
          <article class="transfer-item">

            <div class="method-row">
              <h3>International Transfer</h3>

              <span class="status ${status}">
                ${status}
              </span>
            </div>

            <p><strong>Transfer ID:</strong> ${id}</p>

            <div class="transfer-grid">

              <div class="transfer-detail">
                <strong>Sender Name</strong>
                <span>${escapeHTML(item.senderName || "-")}</span>
              </div>

              <div class="transfer-detail">
                <strong>Sender Email</strong>
                <span>${escapeHTML(item.senderEmail || "-")}</span>
              </div>

              <div class="transfer-detail">
                <strong>Sender UID</strong>
                <span>${escapeHTML(item.senderUid || "-")}</span>
              </div>

              <div class="transfer-detail">
                <strong>Transfer Date</strong>
                <span>${escapeHTML(formatDate(item.createdAt))}</span>
              </div>

              <div class="transfer-detail">
                <strong>From Country</strong>
                <span>${escapeHTML(item.fromCountry || "-")}</span>
              </div>

              <div class="transfer-detail">
                <strong>To Country</strong>
                <span>${escapeHTML(item.toCountry || "-")}</span>
              </div>

              <div class="transfer-detail">
                <strong>Send Amount</strong>
                <span>${escapeHTML(formatMoney(item.sendAmount, sendCurrency))}</span>
              </div>

              <div class="transfer-detail">
                <strong>Receive Amount</strong>
                <span>${escapeHTML(formatMoney(item.receiveAmount, receiveCurrency))}</span>
              </div>

              <div class="transfer-detail">
                <strong>Exchange Rate</strong>
                <span>
                  1 ${escapeHTML(sendCurrency)}
                  =
                  ${escapeHTML(item.exchangeRate ?? "-")}
                  ${escapeHTML(receiveCurrency)}
                </span>
              </div>

              <div class="transfer-detail">
                <strong>Recipient Bank</strong>
                <span>${escapeHTML(item.recipientBank || "-")}</span>
              </div>

              <div class="transfer-detail">
                <strong>Recipient Name</strong>
                <span>${escapeHTML(item.recipientName || "-")}</span>
              </div>

              <div class="transfer-detail">
                <strong>Account Number</strong>
                <span>${escapeHTML(item.accountNumber || "-")}</span>
              </div>

              <div class="transfer-detail">
                <strong>Recipient Phone</strong>
                <span>${escapeHTML(item.recipientPhone || "-")}</span>
              </div>

              <div class="transfer-detail">
                <strong>Note</strong>
                <span>${escapeHTML(item.note || "-")}</span>
              </div>

            </div>

            ${status === "pending" ? `
              <div class="transfer-actions">

                <button
                  class="success transfer-approve-btn"
                  type="button"
                  data-id="${id}">
                  Approve Transfer
                </button>

                <button
                  class="danger transfer-reject-btn"
                  type="button"
                  data-id="${id}">
                  Reject & Refund
                </button>

              </div>
            ` : ""}

            <div class="message" id="transfer-message-${id}"></div>

          </article>
        `;
      }).join("");

    setTransferMessage(
      `${internationalTransferRecords.length} transfer request(s) loaded.`,
      "ok"
    );

  } catch (error) {
    els.internationalTransfers.innerHTML = `
      <div class="message error">
        ${escapeHTML(error.message)}
      </div>
    `;

    setTransferMessage(error.message, "error");
    throw error;
  }
}

async function approveInternationalTransfer(id, button) {
  const transfer = internationalTransferRecords.find(
    item => item.id === id
  );

  if (!transfer) {
    alert("Transfer request not found.");
    return;
  }

  const confirmed = confirm(
    "IMPORTANT:\n\n" +
    "Have you actually completed the external bank payout?\n\n" +
    "This approval changes the transfer status. It does not itself send money to a bank."
  );

  if (!confirmed) return;

  button.disabled = true;
  button.textContent = "Approving...";

  try {
    const data = await apiRequest(
      `/api/admin/international-transfers/${encodeURIComponent(id)}/approve`,
      { method: "POST" }
    );

    setTransferMessage(
      data.message || "International transfer approved.",
      "ok"
    );

    await loadInternationalTransfers();

  } catch (error) {
    setMessage(
      $(`transfer-message-${id}`),
      error.message,
      "error"
    );

    button.disabled = false;
    button.textContent = "Approve Transfer";
  }
}

async function rejectInternationalTransfer(id, button) {
  const transfer = internationalTransferRecords.find(
    item => item.id === id
  );

  if (!transfer) {
    alert("Transfer request not found.");
    return;
  }

  const reason = prompt(
    "Enter the reason for rejecting this transfer:"
  );

  if (reason === null) return;

  if (!reason.trim()) {
    alert("Please enter a rejection reason.");
    return;
  }

  const confirmed = confirm(
    "Reject this transfer and request a backend refund?\n\n" +
    `Amount: ${formatMoney(transfer.sendAmount, transfer.sendCurrency)}\n\n` +
    "Continue only if you have verified the request."
  );

  if (!confirmed) return;

  button.disabled = true;
  button.textContent = "Refunding...";

  try {
    const data = await apiRequest(
      `/api/admin/international-transfers/${encodeURIComponent(id)}/reject`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() })
      }
    );

    setTransferMessage(
      data.message || "Transfer rejected. Check the backend refund result.",
      "ok"
    );

    await loadInternationalTransfers();

  } catch (error) {
    setMessage(
      $(`transfer-message-${id}`),
      error.message,
      "error"
    );

    button.disabled = false;
    button.textContent = "Reject & Refund";
  }
}

/* =====================================
   PAYMENT METHODS
===================================== */

function renderQrPreview(url) {
  if (!els.qrPreview) return;

  if (currentQrPreviewUrl) {
    URL.revokeObjectURL(currentQrPreviewUrl);
    currentQrPreviewUrl = null;
  }

  if (!url) {
    els.qrPreview.removeAttribute("src");
    els.qrPreview.classList.add("hidden");
    return;
  }

  els.qrPreview.src = url;
  els.qrPreview.classList.remove("hidden");
}

function clearMethodForm() {
  if (!els.methodForm) return;

  els.methodForm.reset();

  if (els.methodId) els.methodId.value = "";
  if (els.enabled) els.enabled.checked = true;
  if (els.qrFile) els.qrFile.value = "";

  renderQrPreview("");

  setQrMessage("");
  setMethodMessage("");

  if (els.saveMethod) {
    els.saveMethod.textContent = "Save Payment Method";
  }
}

function editMethod(id) {
  const method = configuredMethods.find(item => item.id === id);

  if (!method) return;

  els.methodId.value = method.id;
  els.country.value = method.country || "Thailand";
  els.currency.value = method.currency || "THB";
  els.name.value = method.name || "";
  els.bank.value = method.bank || "";
  els.accountName.value = method.accountName || "";
  els.accountNumber.value = method.accountNumber || "";
  els.instructions.value = method.instructions || "";
  els.enabled.checked = method.enabled === true;

  if (els.qrFile) els.qrFile.value = "";

  els.saveMethod.textContent = "Update Payment Method";

  renderQrPreview(method.qrUrl || "");

  setQrMessage(
    method.qrUrl
      ? "Current QR image loaded."
      : "No QR image uploaded."
  );

  setMethodMessage(`Editing: ${method.name}`, "ok");

  els.methodForm.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

async function loadPaymentMethods() {
  if (!els.methods) return;

  els.methods.textContent = "Loading payment methods...";

  try {
    const data = await apiRequest("/api/admin/deposit/methods");

    configuredMethods = Array.isArray(data.methods)
      ? data.methods
      : [];

    if (!configuredMethods.length) {
      els.methods.innerHTML =
        '<div class="empty">No payment methods configured yet.</div>';
    } else {
      els.methods.innerHTML = configuredMethods.map(method => `
        <div class="method-item">

          <div class="method-row">
            <strong>${escapeHTML(method.name)}</strong>

            <span class="status ${method.enabled ? "approved" : "rejected"}">
              ${method.enabled ? "Enabled" : "Disabled"}
            </span>
          </div>

          <p class="muted">
            ${escapeHTML(method.country)} · ${escapeHTML(method.currency)}
          </p>

          <p><strong>Bank / Provider:</strong>
            ${escapeHTML(method.bank || "-")}
          </p>

          <p><strong>Account Name:</strong>
            ${escapeHTML(method.accountName || "-")}
          </p>

          <p><strong>Account Number:</strong>
            ${escapeHTML(method.accountNumber || "-")}
          </p>

          <p><strong>Instructions:</strong>
            ${escapeHTML(method.instructions || "-")}
          </p>

          ${method.qrUrl ? `
            <p><strong>Payment QR Code:</strong></p>
            <img
              class="qr-preview"
              src="${escapeHTML(method.qrUrl)}"
              alt="Payment QR Code">
          ` : `
            <p class="muted">No QR image uploaded.</p>
          `}

          <div class="actions">

            <button
              class="secondary edit-method-btn"
              type="button"
              data-id="${escapeHTML(method.id)}">
              Edit / Manage QR
            </button>

            <button
              class="secondary toggle-method-btn"
              type="button"
              data-id="${escapeHTML(method.id)}">
              ${method.enabled ? "Disable" : "Enable"}
            </button>

          </div>
        </div>
      `).join("");
    }

    updateStats();

  } catch (error) {
    els.methods.innerHTML = `
      <div class="message error">
        ${escapeHTML(error.message)}
      </div>
    `;

    updateStats();
    throw error;
  }
}

async function savePaymentMethods() {
  const id = els.methodId.value.trim();

  const method = {
    id: id || `method_${Date.now()}`,
    country: els.country.value,
    currency: els.currency.value,
    name: els.name.value.trim(),
    bank: els.bank.value.trim(),
    accountName: els.accountName.value.trim(),
    accountNumber: els.accountNumber.value.trim(),
    instructions: els.instructions.value.trim(),
    enabled: els.enabled.checked
  };

  if (!method.name || !method.accountName || !method.accountNumber) {
    throw new Error(
      "Please fill in payment method, account name, and account number."
    );
  }

  const updatedMethods = [...configuredMethods];

  const index = updatedMethods.findIndex(
    item => item.id === method.id
  );

  if (index >= 0) {
    updatedMethods[index] = {
      ...updatedMethods[index],
      ...method
    };
  } else {
    updatedMethods.push(method);
  }

  await apiRequest("/api/admin/deposit/methods", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ methods: updatedMethods })
  });

  await loadPaymentMethods();
  clearMethodForm();

  setMethodMessage("Payment methods saved successfully.", "ok");
}

async function toggleMethod(id) {
  const updatedMethods = configuredMethods.map(method => {
    if (method.id !== id) return method;

    return {
      ...method,
      enabled: method.enabled !== true
    };
  });

  await apiRequest("/api/admin/deposit/methods", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ methods: updatedMethods })
  });

  await loadPaymentMethods();
}

/* =====================================
   QR IMAGE UPLOAD
===================================== */

async function uploadPaymentQr() {
  const methodId = els.methodId.value.trim();
  const file = els.qrFile.files?.[0];

  if (!methodId) {
    throw new Error(
      "Save the payment method first, then click Edit / Manage QR."
    );
  }

  if (!file) {
    throw new Error("Please select a QR image first.");
  }

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error("Only JPG, PNG, and WEBP images are allowed.");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("QR image must be 5 MB or smaller.");
  }

  const formData = new FormData();
  formData.append("qr", file);

  const data = await apiRequest(
    `/api/admin/deposit/methods/${encodeURIComponent(methodId)}/qr`,
    {
      method: "POST",
      body: formData
    }
  );

  await loadPaymentMethods();

  const updatedMethod = configuredMethods.find(
    item => item.id === methodId
  );

  if (updatedMethod) {
    renderQrPreview(
      updatedMethod.qrUrl || data.qrUrl || data.url || ""
    );
  }

  els.qrFile.value = "";

  setQrMessage(
    data.message || "QR image uploaded successfully.",
    "ok"
  );
}

/* =====================================
   EXCHANGE RATE MANAGEMENT
===================================== */

function getRatesObject(data) {
  return (
    data.rates ||
    data.exchangeRates ||
    data.settings ||
    data
  );
}

function displayRate(value) {
  if (value === null || value === undefined || value === "") {
    return "Not set";
  }

  const number = Number(value);

  if (!Number.isFinite(number)) return "Not set";

  return number.toLocaleString("en-US", {
    maximumFractionDigits: 8
  });
}

async function loadExchangeRates() {
  if (!els.thbRateCurrent || !els.mmkRateCurrent) return;

  setRateMessage("Loading exchange rates...");

  try {
    const data = await apiRequest("/api/admin/exchange-rates");
    const rates = getRatesObject(data);

    const thbRate = rates.thbToMmk ?? null;
    const mmkRate = rates.mmkToThb ?? null;

    els.thbRateCurrent.textContent =
      `Current rate: 1 THB = ${displayRate(thbRate)} MMK`;

    els.mmkRateCurrent.textContent =
      `Current rate: 1 MMK = ${displayRate(mmkRate)} THB`;

    if (els.thbToMmk) {
      els.thbToMmk.value = thbRate === null ? "" : thbRate;
    }

    if (els.mmkToThb) {
      els.mmkToThb.value = mmkRate === null ? "" : mmkRate;
    }

    setRateMessage("Exchange rates loaded.", "ok");

  } catch (error) {
    setRateMessage(
      `Unable to load exchange rates: ${error.message}`,
      "error"
    );

    throw error;
  }
}

async function saveExchangeRate(field, input, button, label) {
  if (!input || !button) return;

  const value = Number(input.value);

  if (
    input.value.trim() === "" ||
    !Number.isFinite(value) ||
    value <= 0 ||
    value > 1000000000
  ) {
    setRateMessage(
      `Enter a valid ${label} rate greater than 0.`,
      "error"
    );

    input.focus();
    return;
  }

  const originalText = button.textContent;

  button.disabled = true;
  button.textContent = "Saving...";

  try {
    await apiRequest("/api/admin/exchange-rates", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        [field]: value
      })
    });

    await loadExchangeRates();

    setRateMessage(`${label} rate saved successfully.`, "ok");

  } catch (error) {
    setRateMessage(
      `Unable to save ${label} rate: ${error.message}`,
      "error"
    );
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

/* =====================================
   EVENT LISTENERS
===================================== */


// =====================================
// MYZEN MONEY CRYPTO DEPOSIT REQUESTS
// =====================================

let cryptoDepositRecords = [];
let cryptoDepositPricing = null;

async function loadCryptoDeposits() {
  if (!els.cryptoDeposits) return;

  els.cryptoDeposits.textContent = "Loading crypto deposit requests...";

  try {
    cryptoDepositPricing = null;

    try {
      const pricing = await apiRequest("/api/admin/crypto/pricing");

      if (pricing.rates &&
          Number.isFinite(Number(pricing.rates.THB)) &&
          Number.isFinite(Number(pricing.rates.MMK))) {
        cryptoDepositPricing = pricing;
      }
    } catch (pricingError) {
      console.warn("Unable to load live BTC rate for deposit cards:", pricingError);
    }

    const data = await apiRequest("/api/admin/crypto/deposits");
    cryptoDepositRecords = Array.isArray(data.requests) ? data.requests : [];

    if (!cryptoDepositRecords.length) {
      els.cryptoDeposits.innerHTML =
        '<div class="empty">No crypto deposit requests found.</div>';
      return;
    }

    els.cryptoDeposits.innerHTML = cryptoDepositRecords.map(item => {
      const id = escapeHTML(item.id || "");
      const status = String(item.status || "pending").toLowerCase();
      const pending = status === "pending";

      const coin = String(item.coin || "").toUpperCase();
      const currency = String(item.walletCurrency || "").toUpperCase();
      const btcRate = currency === "THB"
        ? Number(cryptoDepositPricing?.rates?.THB)
        : currency === "MMK"
          ? Number(cryptoDepositPricing?.rates?.MMK)
          : NaN;

      const usdtRate = currency === "THB"
        ? Number(cryptoDepositPricing?.usdtRates?.THB)
        : currency === "MMK"
          ? Number(cryptoDepositPricing?.usdtRates?.MMK)
          : NaN;

      const usdtAmount = Number(item.amount);
      const hasUsdtRate =
        coin === "USDT" &&
        Number.isFinite(usdtRate) &&
        usdtRate > 0;

      const usdtRateDisplay = hasUsdtRate
        ? `${usdtRate.toLocaleString("en-US", {
            maximumFractionDigits: currency === "MMK" ? 0 : 2
          })} ${currency} / USDT`
        : "Unavailable";

      const usdtEstimatedValue = hasUsdtRate &&
        Number.isFinite(usdtAmount) &&
        usdtAmount > 0
          ? `${(usdtAmount * usdtRate).toLocaleString("en-US", {
              minimumFractionDigits: currency === "THB" ? 2 : 0,
              maximumFractionDigits: currency === "THB" ? 2 : 0
            })} ${currency}`
          : "Unavailable";

      const usdtRateUpdated = cryptoDepositPricing?.usdtFetchedAt
        ? formatDate(cryptoDepositPricing.usdtFetchedAt)
        : "Unavailable";

      const cryptoFeePercent = Number(cryptoDepositPricing?.fees?.[currency]);
      const hasCryptoFee =
        Number.isFinite(cryptoFeePercent) &&
        cryptoFeePercent >= 0 &&
        cryptoFeePercent <= 100;

      const btcAmount = Number(item.amount);
      const hasBtcRate =
        coin === "BTC" &&
        Number.isFinite(btcRate) &&
        btcRate > 0;

      const rateDisplay = hasBtcRate
        ? `${btcRate.toLocaleString("en-US", {
            maximumFractionDigits: currency === "MMK" ? 0 : 2
          })} ${currency} / BTC`
        : "Unavailable";

      const estimatedValue = hasBtcRate &&
        Number.isFinite(btcAmount) &&
        btcAmount > 0
          ? `${(btcAmount * btcRate).toLocaleString("en-US", {
              minimumFractionDigits: currency === "THB" ? 2 : 0,
              maximumFractionDigits: currency === "THB" ? 2 : 0
            })} ${currency}`
          : "Unavailable";

      const proofButton = item.hasProof
        ? `<button type="button" class="crypto-proof-btn" data-id="${id}">View Screenshot</button>`
        : '<span style="color:#d88;">No screenshot available</span>';

      const actions = pending
        ? `
          <button type="button" class="crypto-approve-btn" data-id="${id}"
            style="background:#c49b42;color:#111;border:0;padding:9px 14px;border-radius:7px;font-weight:700;cursor:pointer;">
            Verify & Approve
          </button>
          <button type="button" class="crypto-reject-btn" data-id="${id}"
            style="background:#492020;color:#fff;border:1px solid #a55;padding:9px 14px;border-radius:7px;cursor:pointer;">
            Reject
          </button>
        `
        : "";

      return `
        <article style="background:#191919;border:1px solid #65512b;border-radius:12px;padding:16px;">
          <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <strong style="color:#e5c36b;">${id}</strong>
            <strong>${escapeHTML(status.toUpperCase())}</strong>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-top:14px;color:#ddd;">
            <div><small>User UID</small><br>${escapeHTML(item.uid || "-")}</div>
            <div><small>Coin / Network</small><br>${escapeHTML(item.coin || "-")} / ${escapeHTML(item.network || "-")}</div>
            <div><small>Crypto Amount</small><br>${escapeHTML(item.amount ?? "-")} ${escapeHTML(item.coin || "")}</div>
            <div><small>Wallet Currency</small><br>${escapeHTML(item.walletCurrency || "-")}</div>
            ${coin === "BTC" ? `
              <div><small>Current BTC Rate</small><br><strong style="color:#e5c36b;">${escapeHTML(rateDisplay)}</strong></div>
              <div><small>Estimated Value (before fee)</small><br><strong style="color:#e5c36b;">${escapeHTML(estimatedValue)}</strong></div>
            ` : ""}
            ${coin === "USDT" ? `
              <div><small>Current USDT Rate</small><br><strong style="color:#e5c36b;">${escapeHTML(usdtRateDisplay)}</strong></div>
              <div><small>Estimated Value (before fee)</small><br><strong style="color:#e5c36b;">${escapeHTML(usdtEstimatedValue)}</strong></div>
              <div><small>Rate Updated</small><br>${escapeHTML(usdtRateUpdated)}</div>
              <div><small>${escapeHTML(currency)} Crypto Fee</small><br><strong style="color:#e5c36b;">${hasCryptoFee ? `${cryptoFeePercent}%` : "Unavailable"}</strong></div>
              <div><small>Gross Credit Amount (Admin input)</small><br>${escapeHTML(item.creditAmount ?? "Enter during approval")}</div>
              <div><small>Fee / Net Credit</small><br>Calculated during approval</div>
            ` : ""}
            <div><small>Verification</small><br>${escapeHTML(item.verificationStatus || "unverified")}</div>
            <div><small>Submitted</small><br>${escapeHTML(formatDate(item.createdAt))}</div>
            <div><small>Credited Amount</small><br>${escapeHTML(item.creditAmount ?? "-")}</div>
            <div><small>TXID</small><br><span style="overflow-wrap:anywhere;">${escapeHTML(item.txid || "-")}</span></div>
          </div>

          ${item.rejectionReason ? `<p style="color:#e99;">Reason: ${escapeHTML(item.rejectionReason)}</p>` : ""}

          <div style="display:flex;gap:9px;flex-wrap:wrap;margin-top:15px;">
            ${proofButton}
            ${actions}
          </div>

          <div id="crypto-proof-${id}" style="margin-top:12px;"></div>
        </article>
      `;
    }).join("");

  } catch (error) {
    els.cryptoDeposits.innerHTML =
      `<div class="message error">${escapeHTML(error.message)}</div>`;
    setCryptoDepositMessage(error.message, "error");
  }
}

async function viewCryptoProof(id, button) {
  const container = document.getElementById(`crypto-proof-${id}`);
  if (!container) return;

  const oldText = button.textContent;
  button.disabled = true;
  button.textContent = "Loading screenshot...";

  try {
    const data = await apiRequest(
      `/api/admin/crypto/deposits/${encodeURIComponent(id)}/proof`
    );

    if (!data.url) throw new Error("Screenshot URL is unavailable.");

    const url = escapeHTML(data.url);

    container.innerHTML = `
      <div style="border:1px solid #65512b;border-radius:10px;padding:12px;">
        <img src="${url}" alt="Crypto payment screenshot"
          style="display:block;max-width:100%;max-height:520px;object-fit:contain;margin:auto;border-radius:6px;">
        <p style="margin:10px 0 0;">
          <a href="${url}" target="_blank" rel="noopener noreferrer"
            style="color:#e5c36b;">Open screenshot in new tab</a>
        </p>
      </div>
    `;

    setCryptoDepositMessage("Payment screenshot loaded.", "ok");

  } catch (error) {
    setCryptoDepositMessage(error.message, "error");
    container.textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = oldText;
  }
}

async function approveCryptoDeposit(id, button) {
  const record = cryptoDepositRecords.find(item => item.id === id);

  if (!record) {
    setCryptoDepositMessage("Deposit request not found. Refresh the list.", "error");
    return;
  }

  const coin = String(record.coin || record.cryptoCoin || "").toUpperCase();

  if (!["BTC", "USDT"].includes(coin)) {
    setCryptoDepositMessage("Unsupported cryptocurrency.", "error");
    return;
  }

  const isBtc = coin === "BTC";

  const txid = prompt("Enter verified blockchain TXID (64 hexadecimal characters):");
  if (txid === null) return;

  const cleanTxid = txid.trim();

  if (!/^[a-fA-F0-9]{64}$/.test(cleanTxid)) {
    setCryptoDepositMessage("Invalid TXID. Enter exactly 64 hexadecimal characters.", "error");
    return;
  }

  const currency = String(record.walletCurrency || "").toUpperCase();
  let creditAmount = null;

  // BTC: backend calculates wallet credit.
  // USDT: retain the existing manual credit workflow.
  if (!isBtc) {
    const rawAmount = prompt(`Enter wallet credit amount in ${currency}:`);
    if (rawAmount === null) return;

    const amountText = rawAmount.trim();

    const validAmount = currency === "MMK"
      ? /^\d+$/.test(amountText)
      : currency === "THB"
        ? /^\d+(?:\.\d{1,2})?$/.test(amountText)
        : false;

    creditAmount = Number(amountText);

    if (!validAmount || !Number.isFinite(creditAmount) || creditAmount <= 0) {
      setCryptoDepositMessage(
        currency === "MMK"
          ? "MMK credit must be a positive whole number."
          : "THB credit must be positive with no more than 2 decimal places.",
        "error"
      );
      return;
    }
  }

  let usdtFeePreview = null;

  if (!isBtc) {
    const feePercent = Number(cryptoDepositPricing?.fees?.[currency]);

    if (!Number.isFinite(feePercent) || feePercent < 0 || feePercent > 100) {
      setCryptoDepositMessage(
        `${currency} crypto fee settings are unavailable. Refresh pricing before approval.`,
        "error"
      );
      return;
    }

    const minorUnit = currency === "THB" ? 100 : 1;
    const grossMinor = Math.round(creditAmount * minorUnit);
    const feeMinor = Math.ceil(grossMinor * feePercent / 100);
    const netMinor = grossMinor - feeMinor;

    if (netMinor <= 0) {
      setCryptoDepositMessage("Net credit must be greater than zero after fee.", "error");
      return;
    }

    const formatCryptoMoney = value =>
      (value / minorUnit).toLocaleString("en-US", {
        minimumFractionDigits: currency === "THB" ? 2 : 0,
        maximumFractionDigits: currency === "THB" ? 2 : 0
      });

    usdtFeePreview = {
      feePercent,
      gross: formatCryptoMoney(grossMinor),
      fee: formatCryptoMoney(feeMinor),
      net: formatCryptoMoney(netMinor)
    };
  }
  const verified = confirm(
    isBtc
      ? "Have you independently verified this BTC transaction on the Bitcoin blockchain, including the destination address, BTC amount, confirmations and TXID? The backend will calculate the wallet credit using the live rate and saved fee."
      : `Have you independently verified this USDT transaction on the correct blockchain network, recipient address, amount and TXID?

Gross Amount: ${usdtFeePreview.gross} ${currency}
Fee (${usdtFeePreview.feePercent}%): ${usdtFeePreview.fee} ${currency}
Net Wallet Credit: ${usdtFeePreview.net} ${currency}

The backend will independently calculate and apply the saved fee.`
  );

  if (!verified) {
    setCryptoDepositMessage("Approval cancelled. Verify the transaction first.", "error");
    return;
  }

  button.disabled = true;

  try {
    const payload = {
      txid: cleanTxid,
      verifiedOnChain: true
    };

    if (!isBtc) {
      payload.creditAmount = creditAmount;
    }

    const response = await apiRequest(
      `/api/admin/crypto/deposits/${encodeURIComponent(id)}/approve`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }
    );

    const result = response.result || {};

    if (isBtc && result.creditAmount !== undefined) {
      setCryptoDepositMessage(
        `BTC approved. Wallet credited: ${result.creditAmount} ${result.currency || currency}.`,
        "ok"
      );
    } else {
      setCryptoDepositMessage(
        "Crypto deposit approved and wallet credited.",
        "ok"
      );
    }

    await loadCryptoDeposits();

  } catch (error) {
    setCryptoDepositMessage(error.message, "error");
  } finally {
    button.disabled = false;
  }
}
async function rejectCryptoDeposit(id, button) {
  const reason = prompt("Enter the reason for rejecting this crypto deposit:");
  if (reason === null) return;

  if (!reason.trim()) {
    setCryptoDepositMessage("A rejection reason is required.", "error");
    return;
  }

  if (!confirm("Reject this crypto deposit? No wallet credit will be added.")) {
    return;
  }

  button.disabled = true;

  try {
    await apiRequest(
      `/api/admin/crypto/deposits/${encodeURIComponent(id)}/reject`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() })
      }
    );

    setCryptoDepositMessage("Crypto deposit request rejected.", "ok");
    await loadCryptoDeposits();

  } catch (error) {
    setCryptoDepositMessage(error.message, "error");
  } finally {
    button.disabled = false;
  }
}

if (els.deposits) {
  els.deposits.addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (!button) return;

    const id = button.dataset.id;
    if (!id) return;

    if (button.classList.contains("proof-btn")) {
      await viewProof(id, button);
    } else if (button.classList.contains("approve-btn")) {
      await approveDeposit(id, button);
    } else if (button.classList.contains("reject-btn")) {
      await rejectDeposit(id, button);
    }
  });
}

if (els.cryptoDeposits) {
  els.cryptoDeposits.addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (!button) return;

    const id = button.dataset.id;
    if (!id) return;

    if (button.classList.contains("crypto-proof-btn")) {
      await viewCryptoProof(id, button);
    } else if (button.classList.contains("crypto-approve-btn")) {
      await approveCryptoDeposit(id, button);
    } else if (button.classList.contains("crypto-reject-btn")) {
      await rejectCryptoDeposit(id, button);
    }
  });
}
if (els.userList) {
  els.userList.addEventListener("click", async event => {
    const button = event.target.closest(".user-approve-btn");
    if (!button) return;

    const uid = button.dataset.uid;
    if (!uid) return;

    await approveUser(uid, button);
  });
}


// =====================================
// BANK WITHDRAWALS
// =====================================

async function loadWithdrawals() {
  if (!els.withdrawals) return;

  els.withdrawals.textContent = "Loading withdrawal requests...";

  try {
    const data = await apiRequest("/api/admin/withdrawals");

    withdrawalRecords = Array.isArray(data.withdrawals)
      ? data.withdrawals
      : [];
    renderDailyAnalytics();

    if (!withdrawalRecords.length) {
      els.withdrawals.innerHTML = `
        <div class="empty">
          No bank withdrawal requests found.
        </div>
      `;

      setMessage(els.withdrawalMessage, "Withdrawal list loaded.", "ok");
      return;
    }

    els.withdrawals.innerHTML = withdrawalRecords.map(item => {
      const id = escapeHTML(item.id);
      const status = getStatus(item.status);
      const currency = item.currency || "THB";
      const amount = formatMoney(item.amount, currency);

      const bankName = item.bankName || item.bank || "-";
      const holder = item.accountHolder || item.accountName || "-";
      const accountNumber = item.accountNumber || "-";

      const userName = item.userName || item.name || "-";
      const userEmail = item.email || "-";

      return `
        <article class="transfer-item withdrawal-item">

          <div class="method-row">
            <h3>Bank Withdrawal</h3>
            <span class="status ${status}">${status}</span>
          </div>

          <p><strong>Withdrawal ID:</strong> ${id}</p>

          <div class="transfer-grid">

            <div class="transfer-detail">
              <strong>User Name</strong>
              <span>${escapeHTML(userName)}</span>
            </div>

            <div class="transfer-detail">
              <strong>User Email</strong>
              <span>${escapeHTML(userEmail)}</span>
            </div>

            <div class="transfer-detail">
              <strong>User UID</strong>
              <span>${escapeHTML(item.uid || item.userId || "-")}</span>
            </div>

            <div class="transfer-detail">
              <strong>Country</strong>
              <span>${escapeHTML(item.country || "-")}</span>
            </div>

            <div class="transfer-detail">
              <strong>Withdrawal Amount</strong>
              <span>${escapeHTML(amount)}</span>
            </div>

            <div class="transfer-detail">
              <strong>Bank Name</strong>
              <span>${escapeHTML(bankName)}</span>
            </div>

            <div class="transfer-detail">
              <strong>Account Holder</strong>
              <span>${escapeHTML(holder)}</span>
            </div>

            <div class="transfer-detail">
              <strong>Account Number</strong>
              <span>${escapeHTML(accountNumber)}</span>
            </div>

            <div class="transfer-detail">
              <strong>Request Date</strong>
              <span>${escapeHTML(formatDate(item.createdAt))}</span>
            </div>

            <div class="transfer-detail">
              <strong>Rejection Reason</strong>
              <span>${escapeHTML(item.reason || "-")}</span>
            </div>

          </div>

          ${status === "pending" ? `
            <div class="transfer-actions">

              <button
                class="success withdraw-approve-btn"
                type="button"
                data-id="${id}">
                Approve Withdrawal
              </button>

              <button
                class="danger withdraw-reject-btn"
                type="button"
                data-id="${id}">
                Reject & Refund
              </button>

            </div>
          ` : ""}

          <div class="message" id="withdraw-message-${id}"></div>

        </article>
      `;
    }).join("");

    setMessage(
      els.withdrawalMessage,
      `${withdrawalRecords.length} withdrawal request(s) loaded.`,
      "ok"
    );

  } catch (error) {
    els.withdrawals.innerHTML = `
      <div class="message error">
        ${escapeHTML(error.message)}
      </div>
    `;

    setMessage(els.withdrawalMessage, error.message, "error");
    throw error;
  }
}

async function approveWithdrawal(id, button) {
  const item = withdrawalRecords.find(record => record.id === id);

  if (!item) {
    alert("Withdrawal request not found.");
    return;
  }

  const confirmed = confirm(
    "IMPORTANT BANK PAYOUT CONFIRMATION:\n\n" +
    "Have you actually transferred the money to the bank account?\n\n" +
    "Approving only changes the withdrawal status. " +
    "It does NOT send money to the bank.\n\n" +
    "Continue only after completing the bank transfer."
  );

  if (!confirmed) return;

  button.disabled = true;
  button.textContent = "Approving...";

  try {
    const data = await apiRequest(
      `/api/admin/withdrawals/${encodeURIComponent(id)}/approve`,
      { method: "POST" }
    );

    setMessage(
      els.withdrawalMessage,
      data.message || "Withdrawal approved.",
      "ok"
    );

    await loadWithdrawals();

  } catch (error) {
    setMessage(
      $(`withdraw-message-${id}`),
      error.message,
      "error"
    );

    button.disabled = false;
    button.textContent = "Approve Withdrawal";
  }
}

async function rejectWithdrawal(id, button) {
  const item = withdrawalRecords.find(record => record.id === id);

  if (!item) {
    alert("Withdrawal request not found.");
    return;
  }

  const reason = prompt(
    "Enter the reason for rejecting this bank withdrawal:"
  );

  if (reason === null) return;

  if (!reason.trim()) {
    alert("Please enter a rejection reason.");
    return;
  }

  const confirmed = confirm(
    "Reject this withdrawal and refund the wallet?\n\n" +
    `Amount: ${formatMoney(item.amount, item.currency || "THB")}\n\n` +
    "The backend will process the refund."
  );

  if (!confirmed) return;

  button.disabled = true;
  button.textContent = "Refunding...";

  try {
    const data = await apiRequest(
      `/api/admin/withdrawals/${encodeURIComponent(id)}/reject`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() })
      }
    );

    setMessage(
      els.withdrawalMessage,
      data.message || "Withdrawal rejected and refund processed.",
      "ok"
    );

    await loadWithdrawals();

  } catch (error) {
    setMessage(
      $(`withdraw-message-${id}`),
      error.message,
      "error"
    );

    button.disabled = false;
    button.textContent = "Reject & Refund";
  }
}
if (els.withdrawals) {
  els.withdrawals.addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (!button) return;

    const id = button.dataset.id;
    if (!id) return;

    if (button.classList.contains("withdraw-approve-btn")) {
      await approveWithdrawal(id, button);
    } else if (button.classList.contains("withdraw-reject-btn")) {
      await rejectWithdrawal(id, button);
    }
  });
}
if (els.internationalTransfers) {
  els.internationalTransfers.addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (!button) return;

    const id = button.dataset.id;
    if (!id) return;

    if (button.classList.contains("transfer-approve-btn")) {
      await approveInternationalTransfer(id, button);
    } else if (button.classList.contains("transfer-reject-btn")) {
      await rejectInternationalTransfer(id, button);
    }
  });
}

if (els.refreshInternationalTransfers) {
  els.refreshInternationalTransfers.addEventListener("click", async () => {
    els.refreshInternationalTransfers.disabled = true;

    try {
      await loadInternationalTransfers();
    } catch (error) {
      setTransferMessage(error.message, "error");
    } finally {
      els.refreshInternationalTransfers.disabled = false;
      els.refreshInternationalTransfers.textContent = "↻ Refresh Transfers";
    }
  });
}

if (els.refreshCryptoDeposits) {
  els.refreshCryptoDeposits.addEventListener("click", async () => {
    els.refreshCryptoDeposits.disabled = true;

    try {
      await loadCryptoDeposits();
    } catch (error) {
      setCryptoDepositMessage(error.message, "error");
    } finally {
      els.refreshCryptoDeposits.disabled = false;
      els.refreshCryptoDeposits.textContent = "Refresh Crypto Deposits";
    }
  });
}
if (els.refreshWithdrawals) {
  els.refreshWithdrawals.addEventListener("click", async () => {
    els.refreshWithdrawals.disabled = true;
    els.refreshWithdrawals.textContent = "Refreshing...";

    try {
      await loadWithdrawals();
    } catch (error) {
      setMessage(els.withdrawalMessage, error.message, "error");
    } finally {
      els.refreshWithdrawals.disabled = false;
      els.refreshWithdrawals.textContent = "Refresh Withdrawals";
    }
  });
}
if (els.methods) {
  els.methods.addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (!button) return;

    const id = button.dataset.id;
    if (!id) return;

    if (button.classList.contains("edit-method-btn")) {
      editMethod(id);
      return;
    }

    if (button.classList.contains("toggle-method-btn")) {
      button.disabled = true;

      try {
        await toggleMethod(id);
      } catch (error) {
        alert(error.message);
        button.disabled = false;
      }
    }
  });
}

if (els.methodForm) {
  els.methodForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (els.saveMethod) {
      els.saveMethod.disabled = true;
      els.saveMethod.textContent = "Saving...";
    }

    try {
      await savePaymentMethods();
    } catch (error) {
      setMethodMessage(error.message, "error");
    } finally {
      if (els.saveMethod) {
        els.saveMethod.disabled = false;
        els.saveMethod.textContent = els.methodId.value
          ? "Update Payment Method"
          : "Save Payment Method";
      }
    }
  });
}

if (els.cancelEdit) {
  els.cancelEdit.addEventListener("click", clearMethodForm);
}

if (els.refresh) {
  els.refresh.addEventListener("click", async () => {
    els.refresh.disabled = true;

    try {
      await loadDeposits();
    } catch (error) {
      setAdminMessage(
        `Deposit refresh failed: ${error.message}`,
        "error"
      );
    } finally {
      els.refresh.disabled = false;
    }
  });
}

if (els.refreshMethods) {
  els.refreshMethods.addEventListener("click", async () => {
    els.refreshMethods.disabled = true;

    try {
      await loadPaymentMethods();
      setMethodMessage("Payment methods refreshed.", "ok");
    } catch (error) {
      setMethodMessage(error.message, "error");
    } finally {
      els.refreshMethods.disabled = false;
    }
  });
}

if (els.qrFile) {
  els.qrFile.addEventListener("change", () => {
    const file = els.qrFile.files?.[0];
    if (!file) return;

    if (currentQrPreviewUrl) {
      URL.revokeObjectURL(currentQrPreviewUrl);
    }

    currentQrPreviewUrl = URL.createObjectURL(file);

    if (els.qrPreview) {
      els.qrPreview.src = currentQrPreviewUrl;
      els.qrPreview.classList.remove("hidden");
    }

    setQrMessage("Image selected. Click Upload / Replace QR Image.");
  });
}

if (els.uploadQr) {
  els.uploadQr.addEventListener("click", async () => {
    els.uploadQr.disabled = true;
    els.uploadQr.textContent = "Uploading...";

    try {
      await uploadPaymentQr();
    } catch (error) {
      setQrMessage(error.message, "error");
    } finally {
      els.uploadQr.disabled = false;
      els.uploadQr.textContent = "Upload / Replace QR Image";
    }
  });
}

if (els.refreshRates) {
  els.refreshRates.addEventListener("click", async () => {
    els.refreshRates.disabled = true;

    try {
      await loadExchangeRates();
    } catch (error) {
      console.error("Exchange rate refresh error:", error);
    } finally {
      els.refreshRates.disabled = false;
    }
  });
}

if (els.saveThbRate) {
  els.saveThbRate.addEventListener("click", async () => {
    await saveExchangeRate(
      "thbToMmk",
      els.thbToMmk,
      els.saveThbRate,
      "THB → MMK"
    );
  });
}

if (els.saveMmkRate) {
  els.saveMmkRate.addEventListener("click", async () => {
    await saveExchangeRate(
      "mmkToThb",
      els.mmkToThb,
      els.saveMmkRate,
      "MMK → THB"
    );
  });
}

if (els.userSearch) {
  els.userSearch.addEventListener("input", renderUsers);
}

if (els.refreshUsers) {
  els.refreshUsers.addEventListener("click", async () => {
    els.refreshUsers.disabled = true;
    els.refreshUsers.textContent = "Refreshing...";

    try {
      await loadUsers();
    } catch (error) {
      setUserMessage(error.message, "error");
    } finally {
      els.refreshUsers.disabled = false;
      els.refreshUsers.textContent = "↻ Refresh Users";
    }
  });
}

if (els.logout) {
  els.logout.addEventListener("click", async () => {
    try {
      await signOut(auth);
      window.location.href = "login.html";
    } catch (error) {
      alert(`Unable to log out: ${error.message}`);
    }
  });
}

if (els.country && els.currency) {
  els.country.addEventListener("change", () => {
    els.currency.value =
      els.country.value === "Myanmar" ? "MMK" : "THB";
  });
}


/* =====================================
   MYZEN MONEY CRYPTO DEPOSIT SETTINGS
===================================== */

const cryptoMethodsContainer = $("cryptoMethodList");
const cryptoSettingsMessage = $("cryptoSettingsMessage");
const cryptoSaveButton = $("saveCryptoSettings");
const cryptoRefreshButton = $("refreshCryptoSettings");
const btcRateTHBElement = $("btcRateTHB");
const btcRateMMKElement = $("btcRateMMK");
const btcFeeTHBInput = $("btcFeeTHB");
const btcFeeMMKInput = $("btcFeeMMK");
const btcPricingMessage = $("btcPricingMessage");
const btcPricingRefreshButton = $("refreshBtcPricing");
const btcPricingSaveButton = $("saveBtcPricing");

function setBtcPricingMessage(message, type = "info") {
  if (!btcPricingMessage) return;

  btcPricingMessage.textContent = message;
  btcPricingMessage.style.color =
    type === "error" ? "#ff8585" :
    type === "ok" ? "#9bd6a1" : "#d8b45a";
}


let cryptoConfiguredMethods = [];

function cryptoEscape(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function setCryptoMessage(message, type = "info") {
  if (!cryptoSettingsMessage) return;

  cryptoSettingsMessage.textContent = message;
  cryptoSettingsMessage.style.color =
    type === "error" ? "#ff8585" :
    type === "ok" ? "#9bd6a1" : "#d8b45a";
}

function renderCryptoSettings() {
  if (!cryptoMethodsContainer) return;

  if (!cryptoConfiguredMethods.length) {
    cryptoMethodsContainer.innerHTML =
      '<p style="color:#bdb6a5;">No crypto methods were returned by the server.</p>';
    return;
  }

  cryptoMethodsContainer.innerHTML = cryptoConfiguredMethods.map(method => {
    const id = cryptoEscape(method.id);
    const address = cryptoEscape(method.address || "");
    const qrUrl = cryptoEscape(method.qrUrl || "");
    const title = cryptoEscape(
      `${method.coin || ""} - ${method.network || ""}`
    );

    return `
      <div data-crypto-card="${id}"
        style="background:#191919;border:1px solid #51452c;border-radius:12px;padding:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <h3 style="color:#e2bd62;margin:0;">${title}</h3>
          <label style="display:flex;align-items:center;gap:8px;color:#eee;">
            <input type="checkbox" data-crypto-enabled="${id}"
              ${method.enabled === true ? "checked" : ""}>
            Enabled
          </label>
        </div>

        <label style="display:block;margin-top:14px;color:#c9c1af;">
          Receiving wallet address
        </label>
        <textarea data-crypto-address="${id}" rows="2"
          spellcheck="false"
          placeholder="Enter ${title} receiving address"
          style="box-sizing:border-box;width:100%;margin-top:6px;padding:11px;background:#090909;color:#f5f0df;border:1px solid #66552e;border-radius:8px;resize:vertical;">${address}</textarea>

        <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-top:14px;">
          ${qrUrl
            ? `<img src="${qrUrl}" alt="${title} QR code"
                style="width:110px;height:110px;object-fit:contain;background:#fff;border-radius:8px;padding:5px;">`
            : '<span style="color:#aaa18e;font-size:13px;">No QR image uploaded</span>'}
          <div style="flex:1;min-width:200px;">
            <label style="display:block;color:#c9c1af;">Upload QR image (JPG, PNG, WEBP)</label>
            <input type="file" id="cryptoQrFile-${id}"
              accept="image/jpeg,image/png,image/webp"
              style="display:block;margin-top:8px;color:#ddd;max-width:100%;">
            <button type="button" data-crypto-upload="${id}"
              style="margin-top:10px;background:#29251b;color:#e5c36b;border:1px solid #b89545;border-radius:8px;padding:9px 14px;cursor:pointer;">
              Upload QR
            </button>
          </div>
        </div>
      </div>
    `;
  }).join("");
}

async function loadCryptoPricing() {
  setBtcPricingMessage("Fetching live BTC exchange rates...");

  if (btcRateTHBElement) btcRateTHBElement.textContent = "Loading...";
  if (btcRateMMKElement) btcRateMMKElement.textContent = "Loading...";

  try {
    const data = await apiRequest("/api/admin/crypto/pricing");

    if (!data.rates ||
        !Number.isFinite(Number(data.rates.THB)) ||
        !Number.isFinite(Number(data.rates.MMK))) {
      throw new Error("Live BTC/THB or BTC/MMK rate is unavailable.");
    }

    if (btcRateTHBElement) {
      btcRateTHBElement.textContent =
        `${Number(data.rates.THB).toLocaleString("en-US", {
          maximumFractionDigits: 2
        })} THB`;
    }

    if (btcRateMMKElement) {
      btcRateMMKElement.textContent =
        `${Number(data.rates.MMK).toLocaleString("en-US", {
          maximumFractionDigits: 0
        })} MMK`;
    }

    if (btcFeeTHBInput) {
      btcFeeTHBInput.value = String(data.fees?.THB ?? 0);
    }

    if (btcFeeMMKInput) {
      btcFeeMMKInput.value = String(data.fees?.MMK ?? 0);
    }

    const fetchedDate = data.fetchedAt
      ? new Date(data.fetchedAt).toLocaleString()
      : "Unknown";

    setBtcPricingMessage(
      `Provider: ${data.provider || "Live API"} | Updated: ${fetchedDate} | Age: ${data.ageSeconds ?? "?"} seconds`,
      "ok"
    );

    return data;

  } catch (error) {
    if (btcRateTHBElement) btcRateTHBElement.textContent = "Unavailable";
    if (btcRateMMKElement) btcRateMMKElement.textContent = "Unavailable";

    setBtcPricingMessage(
      error.message || "Unable to load live BTC pricing.",
      "error"
    );

    throw error;
  }
}

async function saveCryptoPricing() {
  const thbText = String(btcFeeTHBInput?.value ?? "").trim();
  const mmkText = String(btcFeeMMKInput?.value ?? "").trim();

  if (!thbText || !mmkText) {
    throw new Error("Enter both THB and MMK fee percentages.");
  }

  const feePercentTHB = Number(thbText);
  const feePercentMMK = Number(mmkText);

  if (!Number.isFinite(feePercentTHB) ||
      !Number.isFinite(feePercentMMK) ||
      feePercentTHB < 0 || feePercentTHB > 100 ||
      feePercentMMK < 0 || feePercentMMK > 100) {
    throw new Error("THB and MMK fees must each be between 0 and 100 percent.");
  }

  await apiRequest("/api/admin/crypto/pricing", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      feePercentTHB,
      feePercentMMK
    })
  });

  await loadCryptoPricing();

  setBtcPricingMessage(
    "BTC and USDT THB/MMK crypto fees saved successfully.",
    "ok"
  );
}
async function loadCryptoSettings() {
  if (!cryptoMethodsContainer) return;

  cryptoMethodsContainer.textContent = "Loading crypto deposit settings...";
  setCryptoMessage("Connecting to crypto settings API...");

  const data = await apiRequest("/api/admin/crypto/deposit-settings");

  cryptoConfiguredMethods = Array.isArray(data.methods)
    ? data.methods
    : Array.isArray(data.settings?.methods)
      ? data.settings.methods
      : [];

  renderCryptoSettings();
  setCryptoMessage("Crypto settings loaded.", "ok");
}

async function saveCryptoSettings() {
  if (!cryptoMethodsContainer) return;

  const methods = cryptoConfiguredMethods.map(method => {
    const addressInput = cryptoMethodsContainer.querySelector(
      `[data-crypto-address="${CSS.escape(method.id)}"]`
    );

    const enabledInput = cryptoMethodsContainer.querySelector(
      `[data-crypto-enabled="${CSS.escape(method.id)}"]`
    );

    return {
      id: method.id,
      address: addressInput ? addressInput.value.trim() : "",
      enabled: enabledInput ? enabledInput.checked : false
    };
  });

  if (methods.some(method => method.address.length > 200)) {
    throw new Error("A receiving address is too long.");
  }

  await apiRequest("/api/admin/crypto/deposit-settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ methods })
  });

  await loadCryptoSettings();
  setCryptoMessage("Crypto deposit settings saved successfully.", "ok");
}

async function uploadCryptoQr(methodId) {
  const fileInput = $(`cryptoQrFile-${methodId}`);
  const file = fileInput?.files?.[0];

  if (!file) {
    throw new Error("Please select a QR image first.");
  }

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  if (!allowedTypes.includes(file.type)) {
    throw new Error("Only JPG, PNG, and WEBP images are allowed.");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("QR image must be 5 MB or smaller.");
  }

  const formData = new FormData();
  formData.append("qr", file);

  await apiRequest(
    `/api/admin/crypto/deposit-settings/${encodeURIComponent(methodId)}/qr`,
    {
      method: "POST",
      body: formData
    }
  );

  await loadCryptoSettings();
  setCryptoMessage("Crypto QR image uploaded successfully.", "ok");
}

if (btcPricingRefreshButton) {
  btcPricingRefreshButton.addEventListener("click", async () => {
    btcPricingRefreshButton.disabled = true;

    try {
      await loadCryptoPricing();
    } catch (error) {
      setBtcPricingMessage(error.message, "error");
    } finally {
      btcPricingRefreshButton.disabled = false;
    }
  });
}

if (btcPricingSaveButton) {
  btcPricingSaveButton.addEventListener("click", async () => {
    btcPricingSaveButton.disabled = true;

    try {
      await saveCryptoPricing();
    } catch (error) {
      setBtcPricingMessage(error.message, "error");
    } finally {
      btcPricingSaveButton.disabled = false;
    }
  });
}
if (cryptoSaveButton) {
  cryptoSaveButton.addEventListener("click", async () => {
    cryptoSaveButton.disabled = true;

    try {
      await saveCryptoSettings();
    } catch (error) {
      setCryptoMessage(error.message || "Unable to save crypto settings.", "error");
    } finally {
      cryptoSaveButton.disabled = false;
    }
  });
}

if (cryptoRefreshButton) {
  cryptoRefreshButton.addEventListener("click", async () => {
    cryptoRefreshButton.disabled = true;

    try {
      await loadCryptoSettings();
    } catch (error) {
      setCryptoMessage(error.message || "Unable to load crypto settings.", "error");
    } finally {
      cryptoRefreshButton.disabled = false;
    }
  });
}

if (cryptoMethodsContainer) {
  cryptoMethodsContainer.addEventListener("click", async event => {
    const button = event.target.closest("[data-crypto-upload]");
    if (!button) return;

    const methodId = button.dataset.cryptoUpload;
    button.disabled = true;

    try {
      await uploadCryptoQr(methodId);
    } catch (error) {
      setCryptoMessage(error.message || "Unable to upload QR image.", "error");
    } finally {
      button.disabled = false;
    }
  });
}

/* =====================================
   ADMIN AUTHENTICATION
===================================== */

onAuthStateChanged(auth, async user => {
  if (!user) {
    currentUser = null;
    window.location.href = "login.html";
    return;
  }

  currentUser = user;

  if (authReady) return;
  authReady = true;

  try {
    const tokenResult = await user.getIdTokenResult(true);

    if (
      String(user.email || "").toLowerCase() !==
      ADMIN_EMAIL.toLowerCase()
    ) {
      setAdminMessage(
        "This account is not the configured MYZEN MONEY administrator.",
        "error"
      );

      els.dashboard?.classList.add("hidden");
      return;
    }

    if (tokenResult.claims.admin !== true) {
      setAdminMessage(
        "Admin permission required. The administrator account needs the admin: true custom claim.",
        "error"
      );

      els.dashboard?.classList.add("hidden");
      return;
    }

    setAdminMessage(
      `Administrator access confirmed: ${user.email}`,
      "ok"
    );

    els.dashboard?.classList.remove("hidden");

    const results = await Promise.allSettled([
      loadDeposits(),
      loadPaymentMethods(),
      loadCryptoSettings(),
      loadCryptoPricing(),
      loadExchangeRates(),
      loadInternationalTransfers(),
      loadCryptoDeposits(),
      loadUsers()
    ]);

    const failed = results.filter(
      result => result.status === "rejected"
    );

    if (failed.length) {
      setAdminMessage(
        `Admin access confirmed. ${failed.length} dashboard section(s) failed to load. Check each section for its error.`,
        "error"
      );
    }

  } catch (error) {
    console.error("Admin dashboard error:", error);

    setAdminMessage(
      error.message || "Unable to verify Admin Dashboard access.",
      "error"
    );

    els.dashboard?.classList.add("hidden");
  }
});


// =====================================
// DAILY TRANSACTION ANALYTICS
// =====================================

let dailyAnalyticsRange = 7;

function analyticsDate(value) {
  if (!value) return null;

  let date;

  if (typeof value === "string") {
    date = new Date(value);
  } else if (typeof value === "number") {
    date = new Date(value);
  } else if (typeof value.toDate === "function") {
    date = value.toDate();
  } else if (typeof value.seconds === "number") {
    date = new Date(value.seconds * 1000);
  } else {
    return null;
  }

  return Number.isNaN(date.getTime()) ? null : date;
}

function analyticsCurrencyTotals(records, amountField, currencyField) {
  const totals = { THB: 0, MMK: 0 };

  records.forEach(item => {
    const currency = String(item[currencyField] || "THB").toUpperCase();
    const amount = Number(item[amountField] || 0);

    if (
      Object.prototype.hasOwnProperty.call(totals, currency) &&
      Number.isFinite(amount)
    ) {
      totals[currency] += amount;
    }
  });

  return totals;
}

function analyticsMoneyText(totals) {
  return `THB ${formatMoney(totals.THB, "THB")} · MMK ${formatMoney(totals.MMK, "MMK")}`;
}

function renderDailyAnalytics() {
  const chart = $("dailyAnalyticsChart");
  if (!chart) return;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = new Date(today);
  start.setDate(start.getDate() - (dailyAnalyticsRange - 1));

  const inRange = (records) => records.filter(item => {
    const date = analyticsDate(item.createdAt);
    return date && date >= start && date < new Date(today.getTime() + 86400000);
  });

  const deposits = inRange(depositRecords);
  const withdrawals = inRange(withdrawalRecords);
  const transfers = inRange(internationalTransferRecords);

  const depositTotals = analyticsCurrencyTotals(
    deposits, "amount", "currency"
  );

  const withdrawalTotals = analyticsCurrencyTotals(
    withdrawals, "amount", "currency"
  );

  const transferTotals = analyticsCurrencyTotals(
    transfers, "sendAmount", "sendCurrency"
  );

  const setText = (id, value) => {
    const element = $(id);
    if (element) element.textContent = value;
  };

  setText("analyticsDepositCount", deposits.length.toLocaleString());
  setText("analyticsWithdrawalCount", withdrawals.length.toLocaleString());
  setText("analyticsTransferCount", transfers.length.toLocaleString());

  setText("analyticsDepositAmounts", analyticsMoneyText(depositTotals));
  setText("analyticsWithdrawalAmounts", analyticsMoneyText(withdrawalTotals));
  setText("analyticsTransferAmounts", analyticsMoneyText(transferTotals));

  const days = [];

  for (let i = 0; i < dailyAnalyticsRange; i++) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);

    const key = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-");

    const countForDay = (records) => records.filter(item => {
      const recordDate = analyticsDate(item.createdAt);
      if (!recordDate) return false;

      const recordKey = [
        recordDate.getFullYear(),
        String(recordDate.getMonth() + 1).padStart(2, "0"),
        String(recordDate.getDate()).padStart(2, "0")
      ].join("-");

      return recordKey === key;
    }).length;

    days.push({
      label: date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric"
      }),
      deposit: countForDay(depositRecords),
      withdrawal: countForDay(withdrawalRecords),
      transfer: countForDay(internationalTransferRecords)
    });
  }

  const maxCount = Math.max(
    1,
    ...days.flatMap(day => [
      day.deposit,
      day.withdrawal,
      day.transfer
    ])
  );

  chart.innerHTML = days.map(day => {
    const height = value => value === 0
      ? 2
      : Math.max(5, (value / maxCount) * 140);

    return `
      <div class="analytics-day">
        <div class="analytics-bars">
          <div class="analytics-bar deposit"
            title="Deposits: ${day.deposit}"
            style="height:${height(day.deposit)}px"></div>
          <div class="analytics-bar withdrawal"
            title="Withdrawals: ${day.withdrawal}"
            style="height:${height(day.withdrawal)}px"></div>
          <div class="analytics-bar transfer"
            title="Transfers: ${day.transfer}"
            style="height:${height(day.transfer)}px"></div>
        </div>
        <span class="analytics-day-label">${escapeHTML(day.label)}</span>
      </div>
    `;
  }).join("");
}

document.querySelectorAll("[data-analytics-range]").forEach(button => {
  button.addEventListener("click", () => {
    dailyAnalyticsRange = Number(button.dataset.analyticsRange) === 30
      ? 30
      : 7;

    document.querySelectorAll("[data-analytics-range]").forEach(item => {
      item.classList.toggle("active", item === button);
    });

    renderDailyAnalytics();
  });
});
