import { auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const API_BASE_URL = "https://myzen-money-js.onrender.com";
const $ = id => document.getElementById(id);

let currentUser = null;
let currentCurrency = "THB";
let submitting = false;

const translations = {
  en: {
    title:"Bank Withdrawal", description:"Withdraw your wallet balance to your bank account.",
    bank:"Bank name", holder:"Account holder name", account:"Bank account number",
    amount:"Withdrawal amount", notice:"The requested amount will be held from your wallet. Your administrator will process the bank transfer manually.",
    submit:"Submit withdrawal request", history:"Withdrawal History",
    loading:"Loading withdrawal history...", empty:"No withdrawal requests yet.",
    pending:"Pending", approved:"Approved", rejected:"Rejected",
    success:"Withdrawal request submitted.", failed:"Could not submit withdrawal request.",
    required:"Please complete all bank details and enter a valid amount.",
    login:"Please log in to continue.", date:"Requested", masked:"Account",
    rejectReason:"Reason", network:"Network error. Please try again."
  },
  my: {
    title:"ဘဏ်မှ ငွေထုတ်ယူရန်", description:"သင့် Wallet လက်ကျန်ငွေကို ဘဏ်အကောင့်သို့ ထုတ်ယူပါ။",
    bank:"ဘဏ်အမည်", holder:"အကောင့်ပိုင်ရှင်အမည်", account:"ဘဏ်အကောင့်နံပါတ်",
    amount:"ထုတ်ယူမည့်ငွေပမာဏ", notice:"တောင်းဆိုသည့်ငွေကို Wallet မှ ယာယီထိန်းထားပါမည်။ Admin က ဘဏ်ငွေလွှဲခြင်းကို ကိုယ်တိုင်ဆောင်ရွက်ပါမည်။",
    submit:"ငွေထုတ်ယူရန် တင်သွင်းမည်", history:"ငွေထုတ်မှတ်တမ်း",
    loading:"မှတ်တမ်းများ ရယူနေသည်...", empty:"ငွေထုတ်မှတ်တမ်း မရှိသေးပါ။",
    pending:"စောင့်ဆိုင်းဆဲ", approved:"အတည်ပြုပြီး", rejected:"ပယ်ချပြီး",
    success:"ငွေထုတ်တောင်းဆိုမှု တင်ပြီးပါပြီ။", failed:"ငွေထုတ်တောင်းဆိုမှု မအောင်မြင်ပါ။",
    required:"ဘဏ်အချက်အလက်နှင့် မှန်ကန်သော ငွေပမာဏ ဖြည့်ပါ။",
    login:"ဆက်လုပ်ရန် Login ဝင်ပါ။", date:"တောင်းဆိုသည့်နေ့", masked:"အကောင့်",
    rejectReason:"အကြောင်းပြချက်", network:"Network ချိတ်ဆက်မှု မအောင်မြင်ပါ။"
  },
  th: {
    title:"ถอนเงินผ่านธนาคาร", description:"ถอนยอดเงินจากกระเป๋าไปยังบัญชีธนาคารของคุณ",
    bank:"ชื่อธนาคาร", holder:"ชื่อเจ้าของบัญชี", account:"เลขที่บัญชีธนาคาร",
    amount:"จำนวนเงินที่ถอน", notice:"ระบบจะกันยอดเงินที่ร้องขอไว้ ผู้ดูแลระบบจะดำเนินการโอนเงินผ่านธนาคารด้วยตนเอง",
    submit:"ส่งคำขอถอนเงิน", history:"ประวัติการถอนเงิน",
    loading:"กำลังโหลดประวัติ...", empty:"ยังไม่มีรายการถอนเงิน",
    pending:"รอดำเนินการ", approved:"อนุมัติแล้ว", rejected:"ปฏิเสธแล้ว",
    success:"ส่งคำขอถอนเงินแล้ว", failed:"ไม่สามารถส่งคำขอได้",
    required:"กรุณากรอกข้อมูลธนาคารและจำนวนเงินให้ถูกต้อง",
    login:"กรุณาเข้าสู่ระบบ", date:"วันที่ขอถอน", masked:"บัญชี",
    rejectReason:"เหตุผล", network:"เกิดข้อผิดพลาดในการเชื่อมต่อ"
  }
};

function language() {
  const value = localStorage.getItem("myzen_language") || "en";
  return translations[value] ? value : "en";
}
function t(key) { return translations[language()][key] || translations.en[key] || key; }

function applyLanguage() {
  $("pageTitle").textContent = t("title");
  $("pageDescription").textContent = t("description");
  $("withdrawNotice").textContent = t("notice");
  $("submitBtn").textContent = t("submit");
  $("historyTitle").textContent = t("history");
  $("historyList").textContent = t("loading");
  document.querySelector('label[for="bankName"]').textContent = t("bank");
  document.querySelector('label[for="accountName"]').textContent = t("holder");
  document.querySelector('label[for="accountNumber"]').textContent = t("account");
  document.querySelector('label[for="amount"]').childNodes[0].textContent = t("amount") + " (";
}
applyLanguage();
window.addEventListener("myzen-language-change", applyLanguage);

function showMessage(message, type = "error") {
  const el = $("formMessage");
  el.textContent = message;
  el.className = `message show ${type}`;
}

async function apiRequest(endpoint, options = {}) {
  if (!currentUser) throw new Error(t("login"));
  const token = await currentUser.getIdToken();
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.success === false) {
    throw new Error(data.message || t("failed"));
  }
  return data;
}

function formatAmount(value, currency) {
  const number = Number(value);
  return `${currency === "THB" ? number.toFixed(2) : Math.round(number).toLocaleString()} ${currency}`;
}

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[char]);
}

function formatDate(value) {
  if (!value) return "";
  const date = value._seconds ? new Date(value._seconds * 1000) :
    value.seconds ? new Date(value.seconds * 1000) :
    new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
}

async function loadCurrency() {
  const profile = await getDoc(doc(db, "users", currentUser.uid));
  if (!profile.exists()) throw new Error("Wallet profile not found.");
  const country = String(profile.data().country || "").toLowerCase();
  if (["thailand", "th"].includes(country)) currentCurrency = "THB";
  else if (["myanmar", "mm", "burma"].includes(country)) currentCurrency = "MMK";
  else throw new Error("Unsupported wallet country.");
  $("currency").textContent = currentCurrency;
  $("amount").step = currentCurrency === "THB" ? "0.01" : "1";
  $("amount").min = currentCurrency === "THB" ? "0.01" : "1";
}

async function loadHistory() {
  $("historyList").textContent = t("loading");
  try {
    const data = await apiRequest("/api/withdrawals/my");
    const items = Array.isArray(data.withdrawals) ? data.withdrawals :
      Array.isArray(data.items) ? data.items : [];
    if (!items.length) {
      $("historyList").textContent = t("empty");
      return;
    }
    $("historyList").innerHTML = items.map(item => {
      const status = String(item.status || "pending").toLowerCase();
      const statusText = t(status) || status;
      const masked = item.accountNumberMasked || "";
      return `<article class="request">
        <div class="request-head">
          <span class="amount">${safe(formatAmount(item.amount, item.currency || currentCurrency))}</span>
          <span class="status ${safe(status)}">${safe(statusText)}</span>
        </div>
        <div class="small">${safe(item.bankName || "")} ${masked ? "· " + safe(t("masked")) + ": " + safe(masked) : ""}</div>
        <div class="small">${safe(t("date"))}: ${safe(formatDate(item.createdAt))}</div>
        ${item.reason ? `<div class="small">${safe(t("rejectReason"))}: ${safe(item.reason)}</div>` : ""}
      </article>`;
    }).join("");
  } catch (error) {
    $("historyList").textContent = error.message || t("network");
  }
}

$("withdrawForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!currentUser || submitting) return;

  const bankName = $("bankName").value.trim();
  const accountName = $("accountName").value.trim();
  const accountNumber = $("accountNumber").value.replace(/\s+/g, "");
  const amountText = $("amount").value.trim();
  const amount = Number(amountText);

  if (!bankName || !accountName || !/^[A-Za-z0-9-]{5,50}$/.test(accountNumber) ||
      !Number.isFinite(amount) || amount <= 0 ||
      (currentCurrency === "MMK" && !Number.isSafeInteger(amount))) {
    showMessage(t("required"));
    return;
  }

  submitting = true;
  $("submitBtn").disabled = true;
  $("submitBtn").textContent = "...";
  try {
    await apiRequest("/api/withdrawals", {
      method: "POST",
      body: JSON.stringify({ bankName, accountName, accountNumber, amount })
    });
    $("withdrawForm").reset();
    showMessage(t("success"), "success");
    await loadHistory();
  } catch (error) {
    showMessage(error.message || t("network"));
  } finally {
    submitting = false;
    $("submitBtn").disabled = false;
    $("submitBtn").textContent = t("submit");
  }
});

onAuthStateChanged(auth, async user => {
  if (!user) {
    window.location.href = "login.html";
    return;
  }
  currentUser = user;
  try {
    await loadCurrency();
    await loadHistory();
  } catch (error) {
    showMessage(error.message || t("network"));
  }
});