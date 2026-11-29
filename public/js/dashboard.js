
import { auth, db } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  doc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const API_BASE_URL = "https://myzen-money-js.onrender.com";

// ==========================================
// SETTINGS
// ==========================================

function getSettings() {
  try {
    return JSON.parse(localStorage.getItem("myzen_settings") || "{}");
  } catch {
    return {};
  }
}

function getTheme() {
  const settings = getSettings();
  const saved = settings.theme || localStorage.getItem("myzen_theme") || "dark";
  return saved === "dark" ? "dark" : "light";
}

function getLanguage() {
  const language = localStorage.getItem("myzen_language") || "en";
  return ["en", "my", "th"].includes(language) ? language : "en";
}

function applyTheme() {
  const theme = getTheme();
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

// ==========================================
// TRANSLATIONS
// ==========================================

const translations = {
  en: {
    "Loading...": "Loading...",
    "Loading account...": "Loading account...",
    "Account profile not found": "Account profile not found",
    "Your account profile does not exist in Firestore.": "Your account profile does not exist in Firestore.",
    "Not added": "Not added",
    "Account Approved": "Account Approved",
    "Waiting for Admin Approval": "Waiting for Admin Approval",
    "Your account is active. Welcome to MYZEN MONEY.": "Your account is active. Welcome to MYZEN MONEY.",
    "Your account is pending. Please wait for Admin approval.": "Your account is pending. Please wait for Admin approval.",
    "Unable to load account": "Unable to load account",
    "Logout Error: ": "Logout Error: ",
    "Welcome, ": "Welcome, ",
    "No transactions yet": "No transactions yet",
    "Your wallet activities will appear here.": "Your wallet activities will appear here.",
    "Loading activity...": "Loading activity...",
    "Unable to load activity": "Unable to load activity",
    "Money Transfer": "Money Transfer",
    "Money Receive": "Money Receive",
    "Withdraw": "Withdraw",
    "International Transfer": "International Transfer",
    "Deposit": "Deposit",
    "Activity Breakdown": "Activity Breakdown",
    "Total Activity": "Total Activity",
    "Latest Transactions": "Latest Transactions",
    "Complete": "Complete",
    "Reject": "Reject",
    "Pending": "Pending",
    "Unknown": "Unknown"
  },

  my: {
    "Loading...": "ဖွင့်နေသည်...",
    "Loading account...": "အကောင့်အချက်အလက်ကို ဖွင့်နေသည်...",
    "Account profile not found": "အကောင့်အချက်အလက် မတွေ့ပါ",
    "Your account profile does not exist in Firestore.": "Firestore တွင် သင့်အကောင့်အချက်အလက် မရှိပါ။",
    "Not added": "မထည့်ရသေးပါ",
    "Account Approved": "အကောင့် အတည်ပြုပြီး",
    "Waiting for Admin Approval": "Admin ၏ အတည်ပြုချက်ကို စောင့်ဆိုင်းနေသည်",
    "Your account is active. Welcome to MYZEN MONEY.": "သင့်အကောင့် အသုံးပြုနိုင်ပါပြီ။ MYZEN MONEY မှ ကြိုဆိုပါတယ်။",
    "Your account is pending. Please wait for Admin approval.": "သင့်အကောင့်သည် စောင့်ဆိုင်းဆဲဖြစ်သည်။ Admin ၏ အတည်ပြုချက်ကို စောင့်ပေးပါ။",
    "Unable to load account": "အကောင့်အချက်အလက်ကို ဖွင့်၍ မရပါ",
    "Logout Error: ": "အကောင့်မှ ထွက်ရာတွင် အမှားဖြစ်သည်: ",
    "Welcome, ": "မင်္ဂလာပါ၊ ",
    "No transactions yet": "ငွေလွှဲမှတ်တမ်း မရှိသေးပါ",
    "Your wallet activities will appear here.": "သင့် Wallet ၏ လုပ်ဆောင်မှုမှတ်တမ်းများကို ဤနေရာတွင် ဖော်ပြပါမည်။",
    "Loading activity...": "လုပ်ဆောင်မှုမှတ်တမ်းများ ဖွင့်နေသည်...",
    "Unable to load activity": "လုပ်ဆောင်မှုမှတ်တမ်းများကို ဖွင့်၍ မရပါ",
    "Money Transfer": "ငွေလွှဲခြင်း",
    "Money Receive": "ငွေလက်ခံခြင်း",
    "Withdraw": "ငွေထုတ်ခြင်း",
    "International Transfer": "နိုင်ငံတကာ ငွေလွှဲခြင်း",
    "Deposit": "ငွေသွင်းခြင်း",
    "Activity Breakdown": "လုပ်ဆောင်မှု အမျိုးအစားခွဲခြားချက်",
    "Total Activity": "စုစုပေါင်း လုပ်ဆောင်မှု",
    "Latest Transactions": "နောက်ဆုံး ငွေလွှဲမှတ်တမ်းများ",
    "Complete": "ပြီးဆုံး",
    "Reject": "ပယ်ချ",
    "Pending": "စောင့်ဆိုင်းဆဲ",
    "Unknown": "မသိရှိပါ"
  },

  th: {
    "Loading...": "\u0e01\u0e33\u0e25\u0e31\u0e07\u0e42\u0e2b\u0e25\u0e14...",
    "Loading account...": "\u0e01\u0e33\u0e25\u0e31\u0e07\u0e42\u0e2b\u0e25\u0e14\u0e1a\u0e31\u0e0d\u0e0a\u0e35...",
    "Account profile not found": "\u0e44\u0e21\u0e48\u0e1e\u0e1a\u0e42\u0e1b\u0e23\u0e44\u0e1f\u0e25\u0e4c\u0e1a\u0e31\u0e0d\u0e0a\u0e35",
    "Your account profile does not exist in Firestore.": "\u0e44\u0e21\u0e48\u0e1e\u0e1a\u0e1a\u0e31\u0e0d\u0e0a\u0e35\u0e02\u0e2d\u0e07\u0e04\u0e38\u0e13\u0e43\u0e19 Firestore",
    "Not added": "\u0e22\u0e31\u0e07\u0e44\u0e21\u0e48\u0e44\u0e14\u0e49\u0e40\u0e1e\u0e34\u0e48\u0e21",
    "Account Approved": "\u0e1a\u0e31\u0e0d\u0e0a\u0e35\u0e44\u0e14\u0e49\u0e23\u0e31\u0e1a\u0e01\u0e32\u0e23\u0e2d\u0e19\u0e38\u0e21\u0e31\u0e15\u0e34\u0e41\u0e25\u0e49\u0e27",
    "Waiting for Admin Approval": "\u0e01\u0e33\u0e25\u0e31\u0e07\u0e23\u0e2d\u0e1c\u0e39\u0e49\u0e14\u0e39\u0e41\u0e25\u0e23\u0e30\u0e1a\u0e1a\u0e2d\u0e19\u0e38\u0e21\u0e31\u0e15\u0e34",
    "Your account is active. Welcome to MYZEN MONEY.": "\u0e1a\u0e31\u0e0d\u0e0a\u0e35\u0e02\u0e2d\u0e07\u0e04\u0e38\u0e13\u0e43\u0e0a\u0e49\u0e07\u0e32\u0e19\u0e44\u0e14\u0e49\u0e41\u0e25\u0e49\u0e27 \u0e22\u0e34\u0e19\u0e14\u0e35\u0e15\u0e49\u0e2d\u0e19\u0e23\u0e31\u0e1a\u0e2a\u0e39\u0e48 MYZEN MONEY",
    "Your account is pending. Please wait for Admin approval.": "\u0e1a\u0e31\u0e0d\u0e0a\u0e35\u0e02\u0e2d\u0e07\u0e04\u0e38\u0e13\u0e2d\u0e22\u0e39\u0e48\u0e23\u0e30\u0e2b\u0e27\u0e48\u0e32\u0e07\u0e23\u0e2d\u0e01\u0e32\u0e23\u0e2d\u0e19\u0e38\u0e21\u0e31\u0e15\u0e34 \u0e42\u0e1b\u0e23\u0e14\u0e23\u0e2d\u0e1c\u0e39\u0e49\u0e14\u0e39\u0e41\u0e25\u0e23\u0e30\u0e1a\u0e1a\u0e2d\u0e19\u0e38\u0e21\u0e31\u0e15\u0e34",
    "Unable to load account": "\u0e44\u0e21\u0e48\u0e2a\u0e32\u0e21\u0e32\u0e23\u0e16\u0e42\u0e2b\u0e25\u0e14\u0e1a\u0e31\u0e0d\u0e0a\u0e35\u0e44\u0e14\u0e49",
    "Logout Error: ": "\u0e40\u0e01\u0e34\u0e14\u0e02\u0e49\u0e2d\u0e1c\u0e34\u0e14\u0e1e\u0e25\u0e32\u0e14\u0e43\u0e19\u0e01\u0e32\u0e23\u0e2d\u0e2d\u0e01\u0e08\u0e32\u0e01\u0e23\u0e30\u0e1a\u0e1a: ",
    "Welcome, ": "\u0e22\u0e34\u0e19\u0e14\u0e35\u0e15\u0e49\u0e2d\u0e19\u0e23\u0e31\u0e1a, ",
    "No transactions yet": "\u0e22\u0e31\u0e07\u0e44\u0e21\u0e48\u0e21\u0e35\u0e23\u0e32\u0e22\u0e01\u0e32\u0e23\u0e18\u0e38\u0e23\u0e01\u0e23\u0e23\u0e21",
    "Your wallet activities will appear here.": "\u0e01\u0e34\u0e08\u0e01\u0e23\u0e23\u0e21\u0e43\u0e19\u0e01\u0e23\u0e30\u0e40\u0e1b\u0e4b\u0e32\u0e40\u0e07\u0e34\u0e19\u0e02\u0e2d\u0e07\u0e04\u0e38\u0e13\u0e08\u0e30\u0e41\u0e2a\u0e14\u0e07\u0e17\u0e35\u0e48\u0e19\u0e35\u0e48",
    "Loading activity...": "\u0e01\u0e33\u0e25\u0e31\u0e07\u0e42\u0e2b\u0e25\u0e14\u0e01\u0e34\u0e08\u0e01\u0e23\u0e23\u0e21...",
    "Unable to load activity": "\u0e44\u0e21\u0e48\u0e2a\u0e32\u0e21\u0e32\u0e23\u0e16\u0e42\u0e2b\u0e25\u0e14\u0e01\u0e34\u0e08\u0e01\u0e23\u0e23\u0e21\u0e44\u0e14\u0e49",
    "Money Transfer": "\u0e42\u0e2d\u0e19\u0e40\u0e07\u0e34\u0e19",
    "Money Receive": "\u0e23\u0e31\u0e1a\u0e40\u0e07\u0e34\u0e19",
    "Withdraw": "\u0e16\u0e2d\u0e19\u0e40\u0e07\u0e34\u0e19",
    "International Transfer": "\u0e42\u0e2d\u0e19\u0e40\u0e07\u0e34\u0e19\u0e23\u0e30\u0e2b\u0e27\u0e48\u0e32\u0e07\u0e1b\u0e23\u0e30\u0e40\u0e17\u0e28",
    "Deposit": "\u0e1d\u0e32\u0e01\u0e40\u0e07\u0e34\u0e19",
    "Activity Breakdown": "\u0e2a\u0e23\u0e38\u0e1b\u0e01\u0e34\u0e08\u0e01\u0e23\u0e23\u0e21",
    "Total Activity": "\u0e01\u0e34\u0e08\u0e01\u0e23\u0e23\u0e21\u0e17\u0e31\u0e49\u0e07\u0e2b\u0e21\u0e14",
    "Latest Transactions": "\u0e23\u0e32\u0e22\u0e01\u0e32\u0e23\u0e18\u0e38\u0e23\u0e01\u0e23\u0e23\u0e21\u0e25\u0e48\u0e32\u0e2a\u0e38\u0e14",
    "Complete": "\u0e2a\u0e33\u0e40\u0e23\u0e47\u0e08",
    "Reject": "\u0e1b\u0e0f\u0e34\u0e40\u0e2a\u0e18",
    "Pending": "\u0e23\u0e2d\u0e14\u0e33\u0e40\u0e19\u0e34\u0e19\u0e01\u0e32\u0e23",
    "Unknown": "\u0e44\u0e21\u0e48\u0e17\u0e23\u0e32\u0e1a"
  }
};

function t(key) {
  const language = getLanguage();
  return translations[language]?.[key] ?? translations.en[key] ?? key;
}

function applyStaticTranslations() {
  if (getLanguage() !== "my") return;

  const map = {
    ".dashboard-tagline": "\u101e\u1004\u1037\u103a\u101b\u1032\u1037 \u1012\u1005\u103a\u1002\u103b\u1005\u103a\u1010\u101a\u103a \u1015\u102d\u102f\u1000\u103a\u1006\u1036\u1021\u102d\u1010\u103a",
    ".balance-card h2": "\u1015\u102d\u102f\u1000\u103a\u1006\u1036\u1021\u102d\u1010\u103a \u101c\u1000\u103a\u1000\u103b\u1014\u103a\u1004\u103d\u1031 \u1005\u102f\u1005\u102f\u1015\u1031\u102b\u1004\u103a\u1038",
    ".dashboard-container > section:nth-of-type(2) .section-heading h2": "\u1021\u1019\u103c\u1014\u103a\u101c\u102f\u1015\u103a\u1006\u1031\u102c\u1004\u103a\u101b\u1014\u103a",
    ".dashboard-container > section:nth-of-type(2) .section-heading p": "\u101e\u1004\u1037\u103a\u1015\u102d\u102f\u1000\u103a\u1006\u1036\u1021\u102d\u1010\u103a\u1000\u102d\u102f \u1005\u102e\u1019\u1036\u1001\u1014\u1037\u103a\u1001\u103d\u1032\u1015\u102b",
    ".quick-actions .quick-action:nth-child(1) > span:nth-child(2)": "\u1014\u102d\u102f\u1004\u103a\u1004\u1036\u1010\u1000\u102c \u1004\u103d\u1031\u101c\u103d\u103e\u1032\u1001\u103c\u1004\u103a\u1038",
    ".quick-actions .quick-action:nth-child(2) > span:nth-child(2)": "\u1004\u103d\u1031\u101e\u103d\u1004\u103a\u1038\u1001\u103c\u1004\u103a\u1038",
    ".quick-actions .quick-action:nth-child(3) > span:nth-child(2)": "QR \u1000\u102f\u1012\u103a \u1005\u1000\u1004\u103a\u1016\u1010\u103a\u1001\u103c\u1004\u103a\u1038",
    ".quick-actions .quick-action:nth-child(4) > span:nth-child(2)": "\u1004\u103d\u1031\u101c\u1000\u103a\u1001\u1036\u1001\u103c\u1004\u103a\u1038",
    ".dashboard-container > section:nth-of-type(3) .section-heading h2": "\u1004\u103d\u1031\u1000\u103c\u1031\u1038\u101d\u1014\u103a\u1006\u1031\u102c\u1004\u103a\u1019\u103e\u102f\u1019\u103b\u102c\u1038",
    ".dashboard-container > section:nth-of-type(3) .section-heading p": "MYZEN MONEY \u101d\u1014\u103a\u1006\u1031\u102c\u1004\u103a\u1019\u103e\u102f\u1019\u103b\u102c\u1038\u1000\u102d\u102f \u101c\u1031\u1037\u101c\u102c\u1015\u102b",
    ".service-grid .menu-item:nth-child(1) > span:nth-child(2)": "\u1004\u103d\u1031\u101e\u103d\u1004\u103a\u1038\u1001\u103c\u1004\u103a\u1038",
    ".service-grid .menu-item:nth-child(2) > span:nth-child(2)": "\u1004\u103d\u1031\u101c\u1000\u103a\u1001\u1036\u1001\u103c\u1004\u103a\u1038",
    ".service-grid .menu-item:nth-child(3) > span:nth-child(2)": "QR \u1000\u102f\u1012\u103a \u1005\u1000\u1004\u103a\u1016\u1010\u103a\u1001\u103c\u1004\u103a\u1038",
    ".service-grid .menu-item:nth-child(4) > span:nth-child(2)": "\u1014\u102d\u102f\u1004\u103a\u1004\u1036\u1010\u1000\u102c \u1004\u103d\u1031\u101c\u103d\u103e\u1032\u1001\u103c\u1004\u103a\u1038",
    ".service-grid .menu-item:nth-child(5) > span:nth-child(2)": "\u1019\u103e\u1010\u103a\u1010\u1019\u103a\u1038",
    ".service-grid .menu-item:nth-child(6) > span:nth-child(2)": "\u1006\u1000\u103a\u1010\u1004\u103a\u1019\u103b\u102c\u1038",
    ".overview-heading h2": "\u1015\u102d\u102f\u1000\u103a\u1006\u1036\u1021\u102d\u1010\u103a \u1021\u1014\u103e\u1005\u103a\u1001\u103b\u102f\u1015\u103a",
    ".overview-heading p": "\u101e\u1004\u1037\u103a MYZEN MONEY \u1021\u1000\u1031\u102c\u1004\u1037\u103a \u101c\u102f\u1015\u103a\u1006\u1031\u102c\u1004\u103a\u1019\u103e\u102f\u1019\u103b\u102c\u1038",
    ".overview-wallet-label": "MYZEN MONEY \u1015\u102d\u102f\u1000\u103a\u1006\u1036\u1021\u102d\u1010\u103a",
    ".overview-wallet-title": "\u101e\u1004\u1037\u103a\u1015\u102d\u102f\u1000\u103a\u1006\u1036\u1021\u102d\u1010\u103a",
    ".overview-wallet-subtitle": "\u101c\u102f\u1036\u1001\u103c\u102f\u1036\u1005\u102d\u1010\u103a\u1001\u103b\u101b\u101e\u1031\u102c \u1012\u1005\u103a\u1002\u103b\u1005\u103a\u1010\u101a\u103a \u1015\u102d\u102f\u1000\u103a\u1006\u1036\u1021\u102d\u1010\u103a",
    ".overview-wallet-footer span:first-child": "\u1015\u102d\u102f\u1000\u103a\u1006\u1036\u1021\u102d\u1010\u103a \u1021\u1000\u1031\u102c\u1004\u1037\u103a",
    ".activity-panel-heading h3": "\u1014\u1031\u102c\u1000\u103a\u1006\u102f\u1036\u1038 \u101c\u102f\u1015\u103a\u1006\u1031\u102c\u1004\u103a\u1019\u103e\u102f\u1019\u103b\u102c\u1038",
    ".activity-label": "\u101c\u102f\u1015\u103a\u1006\u1031\u102c\u1004\u103a\u1019\u103e\u102f",
    "#recentTransactions .empty-transactions h3": "\u101c\u102f\u1015\u103a\u1006\u1031\u102c\u1004\u103a\u1019\u103e\u102f\u1019\u103e\u1010\u103a\u1010\u1019\u103a\u1038\u1019\u103b\u102c\u1038 \u1016\u103d\u1004\u1037\u103a\u1014\u1031\u101e\u100a\u103a...",
    "#recentTransactions .empty-transactions p": "\u101e\u1004\u1037\u103a\u1004\u103d\u1031\u101c\u103d\u103e\u1032\u1019\u103e\u1010\u103a\u1010\u1019\u103a\u1038\u1019\u103b\u102c\u1038\u1000\u102d\u102f \u1016\u103d\u1004\u1037\u103a\u1014\u1031\u1015\u102b\u101e\u100a\u103a\u104b \u1001\u100f\u1005\u1031\u102c\u1004\u1037\u103a\u1015\u1031\u1038\u1015\u102b\u104b",
    ".dashboard-footer div:nth-of-type(1)": "\u101e\u1004\u1037\u103a\u101b\u1032\u1037 \u1012\u1005\u103a\u1002\u103b\u1005\u103a\u1010\u101a\u103a \u1015\u102d\u102f\u1000\u103a\u1006\u1036\u1021\u102d\u1010\u103a",
    ".dashboard-footer div:nth-of-type(2)": "\u101b\u102d\u102f\u1038\u101b\u103e\u1004\u103a\u1038\u104b \u101c\u102f\u1036\u1001\u103c\u102f\u1036\u104b \u1021\u1006\u1004\u103a\u1015\u103c\u1031\u104b",
    ".dashboard-footer div:nth-of-type(3)": "\u00a9 2026 MYZEN MONEY. \u1019\u1030\u1015\u102d\u102f\u1004\u103a\u1001\u103d\u1004\u1037\u103a\u1021\u102c\u1038\u101c\u102f\u1036\u1038 \u101c\u1000\u103a\u101d\u101a\u103a\u101b\u103e\u102d\u101e\u100a\u103a\u104b",
    "#logoutBtn": "\u1021\u1000\u1031\u102c\u1004\u1037\u103a\u1019\u103e \u1011\u103d\u1000\u103a\u101b\u1014\u103a"
  };

  Object.entries(map).forEach(([selector, value]) => {
    const element = document.querySelector(selector);
    if (element) element.textContent = value;
  });
}

applyTheme();
applyStaticTranslations();

// ==========================================
// HTML HELPERS
// ==========================================

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function showMessage(message, color = "#64748b") {
  setText("dashboardMessage", message);

  const element = document.getElementById("dashboardMessage");
  if (element) element.style.color = color;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

// ==========================================
// CURRENCY & DATE
// ==========================================

function formatAmount(amount, currency = "MMK") {
  const number = Math.abs(Number(amount) || 0);

  if (currency === "THB") {
    return "\u0E3F " + number.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  if (currency === "USD") {
    return "$ " + number.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  return "Ks " + number.toLocaleString("en-US", {
    maximumFractionDigits: 2
  });
}

function getTransactionDate(transaction) {
  const value =
    transaction.createdAt ||
    transaction.timestamp ||
    transaction.date ||
    transaction.created_at;

  if (!value) return "";

  let date;

  if (value && typeof value.toDate === "function") {
    date = value.toDate();
  } else if (value && typeof value === "object" && value.seconds) {
    date = new Date(value.seconds * 1000);
  } else if (typeof value === "number") {
    date = new Date(value < 1000000000000 ? value * 1000 : value);
  } else {
    date = new Date(value);
  }

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleString(getLanguage() === "my" ? "my-MM" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

// ==========================================
// TRANSACTION TYPE DETECTION
// ==========================================

function normalizeType(transaction) {
  return String(
    transaction.type ||
    transaction.transactionType ||
    transaction.transaction_type ||
    ""
  ).toLowerCase().replace(/[\s-]+/g, "_");
}

function getActivityCategory(transaction) {
  const type = normalizeType(transaction);

  if (
    type.includes("international_transfer") ||
    type.includes("international")
  ) {
    return "international";
  }

  if (
    type.includes("withdraw") ||
    type.includes("cash_out") ||
    type.includes("cashout")
  ) {
    return "withdraw";
  }

  if (
    type === "deposit" ||
    type.includes("deposit")
  ) {
    return "deposit";
  }

  if (
    type === "receive" ||
    type.includes("receive") ||
    type.includes("incoming")
  ) {
    return "receive";
  }

  if (
    type === "send" ||
    type.includes("send") ||
    type.includes("transfer")
  ) {
    const direction = String(transaction.direction || "").toLowerCase();

    if (direction === "credit" || direction === "in") {
      return "receive";
    }

    return "transfer";
  }

  const direction = String(transaction.direction || "").toLowerCase();

  if (direction === "credit" || direction === "in") {
    return "receive";
  }

  if (direction === "debit" || direction === "out") {
    return "transfer";
  }

  return null;
}

function getCategoryInfo(category) {
  const info = {
    transfer: {
      title: "Money Transfer",
      icon: "\u21C4"
    },
    receive: {
      title: "Money Receive",
      icon: "\u2193"
    },
    withdraw: {
      title: "Withdraw",
      icon: "\u2191"
    },
    international: {
      title: "International Transfer",
      icon: "\u{1F310}"
    },
    deposit: {
      title: "Deposit",
      icon: "+"
    }
  };

  return info[category] || {
    title: "Unknown",
    icon: "\u2022"
  };
}

// ==========================================
// TRANSACTION STATUS
// ==========================================

function getTransactionStatus(transaction) {
  const rawStatus =
    transaction.adminStatus ||
    transaction.admin_status ||
    transaction.adminApprovalStatus ||
    transaction.admin_approval_status ||
    transaction.approvalStatus ||
    transaction.approval_status ||
    transaction.reviewStatus ||
    transaction.review_status ||
    transaction.status ||
    "pending";

  const status = String(rawStatus).toLowerCase().trim();

  if ([
    "approved",
    "admin_approved",
    "complete",
    "completed",
    "success",
    "successful"
  ].includes(status)) {
    return {
      label: t("Complete"),
      className: "complete"
    };
  }

  if ([
    "reject",
    "rejected",
    "admin_rejected",
    "declined",
    "denied"
  ].includes(status)) {
    return {
      label: t("Reject"),
      className: "reject"
    };
  }

  return {
    label: t("Pending"),
    className: "pending"
  };
}

// ==========================================
// ACTIVITY SUMMARY
// ==========================================

function getTransactionAmount(transaction) {
  const amount = Number(
    transaction.amount ??
    transaction.transferAmount ??
    transaction.transfer_amount ??
    transaction.totalAmount ??
    0
  );

  return Number.isFinite(amount) ? Math.abs(amount) : 0;
}

function getTransactionCurrency(transaction) {
  return String(
    transaction.currency ||
    transaction.destinationCurrency ||
    transaction.destination_currency ||
    "MMK"
  ).toUpperCase();
}

function renderActivity(transactions) {
  const container = document.getElementById("recentTransactions");
  if (!container) return;

  if (!Array.isArray(transactions) || transactions.length === 0) {
    container.innerHTML = `
      <div class="empty-transactions">
        <div class="empty-icon">โ”</div>
        <h3>${escapeHTML(t("No transactions yet"))}</h3>
        <p>${escapeHTML(t("Your wallet activities will appear here."))}</p>
      </div>
    `;
    return;
  }

  const categories = {
    transfer: { amount: 0, currency: "MMK" },
    receive: { amount: 0, currency: "MMK" },
    withdraw: { amount: 0, currency: "MMK" },
    international: { amount: 0, currency: "MMK" },
    deposit: { amount: 0, currency: "MMK" }
  };

  const normalizedTransactions = transactions
    .map((transaction) => {
      const category = getActivityCategory(transaction);

      return {
        ...transaction,
        _category: category,
        _amount: getTransactionAmount(transaction),
        _currency: getTransactionCurrency(transaction)
      };
    })
    .filter((transaction) => transaction._category);

  normalizedTransactions.forEach((transaction) => {
    const category = transaction._category;
    categories[category].amount += transaction._amount;
    categories[category].currency = transaction._currency;
  });

  const totalAmount = Object.values(categories)
    .reduce((sum, item) => sum + item.amount, 0);

  const categoryOrder = [
    "transfer",
    "receive",
    "withdraw",
    "international",
    "deposit"
  ];

  const summaryHTML = categoryOrder.map((category) => {
    const item = categories[category];

    if (item.amount <= 0) return "";

    const percent = totalAmount > 0
      ? (item.amount / totalAmount) * 100
      : 0;

    const info = getCategoryInfo(category);

    return `
      <div class="activity-stat">
        <div class="activity-stat-top">
          <span class="activity-stat-name">
            ${escapeHTML(t(info.title))}
          </span>
          <span class="activity-stat-percent">
            ${percent.toFixed(1)}%
          </span>
        </div>

        <div class="activity-stat-amount">
          ${escapeHTML(formatAmount(item.amount, item.currency))}
        </div>

        <div class="activity-progress">
          <div
            class="activity-progress-fill"
            style="width:${Math.min(100, percent)}%"
          ></div>
        </div>
      </div>
    `;
  }).join("");

  const summarySection = summaryHTML
    ? `
      <div class="activity-list-heading">
        ${escapeHTML(t("Activity Breakdown"))}
      </div>

      <div class="activity-summary">
        ${summaryHTML}
      </div>

      <div class="activity-total">
        <span>${escapeHTML(t("Total Activity"))}</span>
        <strong>${escapeHTML(formatAmount(totalAmount, "MMK"))}</strong>
      </div>
    `
    : "";

  const sortedTransactions = normalizedTransactions
    .sort((a, b) => {
      return getDateMilliseconds(b) - getDateMilliseconds(a);
    });

  const latestHTML = sortedTransactions.slice(0, 8).map((transaction) => {
    const info = getCategoryInfo(transaction._category);
    const status = getTransactionStatus(transaction);

    const isIncoming =
      transaction._category === "receive" ||
      transaction._category === "deposit";

    const sign = isIncoming ? "+" : "\u2212";

    return `
      <div class="transaction-row">
        <div class="transaction-icon">
          ${escapeHTML(info.icon)}
        </div>

        <div class="transaction-info">
          <div class="transaction-title">
            ${escapeHTML(t(info.title))}
          </div>

          <div class="transaction-date">
            ${escapeHTML(getTransactionDate(transaction) || "\u2014")}
          </div>
        </div>

        <div class="transaction-right">
          <div class="transaction-amount">
            ${sign}${escapeHTML(formatAmount(
              transaction._amount,
              transaction._currency
            ))}
          </div>

          <span class="transaction-status ${status.className}">
            ${escapeHTML(status.label)}
          </span>
        </div>
      </div>
    `;
  }).join("");

  container.innerHTML = `
    ${summarySection}

    <div class="activity-list-heading">
      ${escapeHTML(t("Latest Transactions"))}
    </div>

    ${
      latestHTML ||
      `<div class="empty-transactions">
        ${escapeHTML(t("No transactions yet"))}
      </div>`
    }
  `;
}

function getDateMilliseconds(transaction) {
  const value =
    transaction.createdAt ||
    transaction.timestamp ||
    transaction.date ||
    transaction.created_at;

  if (!value) return 0;

  if (value && typeof value.toDate === "function") {
    return value.toDate().getTime();
  }

  if (value && typeof value === "object" && value.seconds) {
    return value.seconds * 1000;
  }

  if (typeof value === "number") {
    return value < 1000000000000 ? value * 1000 : value;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

// ==========================================
// LOAD TRANSACTIONS FROM BACKEND
// ==========================================

let activityRequestNumber = 0;

async function loadTransactions(user) {
  const container = document.getElementById("recentTransactions");
  if (!container || !user) return;

  const requestNumber = ++activityRequestNumber;

  container.innerHTML = `
    <div class="empty-transactions">
      <div class="empty-icon">โ”</div>
      <h3>${escapeHTML(t("Loading activity..."))}</h3>
    </div>
  `;

  try {
    const token = await user.getIdToken();

    const response = await fetch(
      `${API_BASE_URL}/api/history/my`,
      {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        }
      }
    );

    const result = await response.json();

    if (requestNumber !== activityRequestNumber) return;

    if (!response.ok || result.success === false) {
      throw new Error(
        result.message || `History request failed (${response.status})`
      );
    }

    const transactions = Array.isArray(result.transactions)
      ? result.transactions
      : [];

    renderActivity(transactions);

  } catch (error) {
    console.error("MYZEN Dashboard Activity Error:", error);

    if (requestNumber !== activityRequestNumber) return;

    container.innerHTML = `
      <div class="empty-transactions">
        <div class="empty-icon">!</div>
        <h3>${escapeHTML(t("Unable to load activity"))}</h3>
        <p>${escapeHTML(error.message || "Please try again later.")}</p>
      </div>
    `;
  }
}

// ==========================================
// FIREBASE USER PROFILE
// ==========================================

let unsubscribeProfile = null;
let currentUser = null;

onAuthStateChanged(auth, (user) => {
  if (unsubscribeProfile) {
    unsubscribeProfile();
    unsubscribeProfile = null;
  }

  currentUser = user;

  if (!user) {
    window.location.href = "login.html";
    return;
  }

  setText("accountStatus", t("Loading account..."));
  setText("balance", t("Loading..."));

  const userRef = doc(db, "users", user.uid);

  unsubscribeProfile = onSnapshot(
    userRef,

    (snapshot) => {
      if (!snapshot.exists()) {
        setText("accountStatus", t("Account profile not found"));

        showMessage(
          t("Your account profile does not exist in Firestore."),
          "#dc2626"
        );

        return;
      }

      const data = snapshot.data();

      const status = String(data.status || "").toLowerCase();

      if (status !== "approved" || !user.emailVerified) {
        window.location.replace(
          status === "unverified" || status === "pending"
            ? "pending.html"
            : "login.html"
        );
        return;
      }

      const name = data.name || user.displayName || "User";
      const country = data.country || "Myanmar";
      const currency =
        data.currency || (country === "Thailand" ? "THB" : "MMK");

      const balance = Number(data.balance || 0);


      // Balance
      if (currency === "THB") {
        setText(
          "balance",
          "\u0E3F " + balance.toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
          })
        );
      } else {
        setText(
          "balance",
          "Ks " + balance.toLocaleString("en-US")
        );
      }

      // Account approval
      if (status === "approved") {
        setText("accountStatus", t("Account Approved"));

        showMessage(
          t("Your account is active. Welcome to MYZEN MONEY."),
          "#16a34a"
        );

        document.querySelectorAll(".menu-item").forEach((item) => {
          item.style.pointerEvents = "auto";
          item.style.opacity = "1";
        });

        document.querySelectorAll(".quick-action").forEach((item) => {
          item.style.pointerEvents = "auto";
          item.style.opacity = "1";
        });

      } else {
        setText("accountStatus", t("Waiting for Admin Approval"));

        showMessage(
          t("Your account is pending. Please wait for Admin approval."),
          "#d97706"
        );

        document.querySelectorAll(".menu-item").forEach((item) => {
          item.style.pointerEvents = "none";
          item.style.opacity = "0.45";
        });

        document.querySelectorAll(".quick-action").forEach((item) => {
          item.style.pointerEvents = "none";
          item.style.opacity = "0.45";
        });
      }
    },

    (error) => {
      console.error("MYZEN Dashboard Error:", error);

      setText("accountStatus", t("Unable to load account"));
      showMessage("Firebase Error: " + error.code, "#dc2626");
    }
  );

  loadTransactions(user);
});

// ==========================================
// LOGOUT
// ==========================================

const logoutBtn = document.getElementById("logoutBtn");

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    try {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      await signOut(auth);
      window.location.href = "login.html";

    } catch (error) {
      alert(t("Logout Error: ") + error.message);
    }
  });
}


