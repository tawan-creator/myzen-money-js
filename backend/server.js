
"use strict";

// ==========================================
// MYZEN MONEY - PRODUCTION WALLET BACKEND
// Wallet Transfers + Deposits + Admin Users
// Transaction History + Online Presence
// Firebase Admin SDK v14
// ==========================================

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const crypto = require("crypto");

const {
  initializeApp,
  cert,
  applicationDefault,
  getApps
} = require("firebase-admin/app");

const {
  getFirestore,
  FieldValue
} = require("firebase-admin/firestore");

const {
  getAuth
} = require("firebase-admin/auth");

const { createUserNotification } = require("./notification-helper");

// ==========================================
// CONFIGURATION
// ==========================================

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const ADMIN_EMAIL = "tharwaiphyol@gmail.com";

const ONLINE_THRESHOLD_MS = 90 * 1000;

app.disable("x-powered-by");

app.use(express.json({
  limit: "100kb"
}));

// ==========================================
// CORS
// ==========================================

const allowedOrigins = (
  process.env.FRONTEND_ORIGINS ||
  "https://myzenmoney.app,https://www.myzenmoney.app,http://localhost:5500,http://127.0.0.1:5500"
)
  .split(",")
  .map(origin => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    console.warn("CORS BLOCKED:", origin);

    return callback(
      new Error("Origin not allowed by MYZEN MONEY CORS.")
    );
  },

  methods: ["GET", "POST", "PUT", "PATCH", "OPTIONS"],

  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "x-admin-bootstrap-secret"
  ],

  credentials: true
}));

// ==========================================
// FIREBASE ADMIN INITIALIZATION
// ==========================================

let firebaseCredential;

try {
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    const serviceAccount = JSON.parse(
      process.env.FIREBASE_SERVICE_ACCOUNT
    );

    if (serviceAccount.private_key) {
      serviceAccount.private_key =
        serviceAccount.private_key.replace(/\\n/g, "\n");
    }

    firebaseCredential = cert(serviceAccount);

  } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    firebaseCredential = applicationDefault();

  } else {
    const serviceAccountPath = path.join(
      __dirname,
      "serviceAccountKey.json"
    );

    const serviceAccount = require(serviceAccountPath);

    firebaseCredential = cert(serviceAccount);
  }

  if (getApps().length === 0) {
    initializeApp({
      credential: firebaseCredential
    });
  }

  console.log("MYZEN FIREBASE ADMIN CONNECTED");

} catch (error) {
  console.error(
    "FIREBASE ADMIN INITIALIZATION ERROR:",
    error.message
  );

  process.exit(1);
}

// ==========================================
// FIRESTORE & AUTH
// ==========================================

const db = getFirestore();
const firebaseAuth = getAuth();

// ==========================================
// RESPONSE HELPERS
// ==========================================

function sendError(res, status, message, code) {
  return res.status(status).json({
    success: false,
    message,
    ...(code ? { code } : {})
  });
}

// ==========================================
// COUNTRY NORMALIZATION
// ==========================================

function normalizeCountry(value) {
  const country = String(value || "")
    .trim()
    .toLowerCase();

  if (
    country === "thailand" ||
    country === "th" ||
    country === "\u0E44\u0E17\u0E22"
  ) {
    return "Thailand";
  }

  if (
    country === "myanmar" ||
    country === "mm" ||
    country === "burma"
  ) {
    return "Myanmar";
  }

  return "";
}

// ==========================================
// COUNTRY CURRENCY
// ==========================================

function getCurrency(country) {
  if (country === "Thailand") return "THB";
  if (country === "Myanmar") return "MMK";

  return "";
}

// ==========================================
// MONEY HELPERS
// ==========================================

function moneyToMinorUnits(amount, currency) {
  if (
    typeof amount !== "number" ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    return null;
  }

  let minorUnits;

  if (currency === "THB") {
    minorUnits = Math.round(amount * 100);

    if (
      Math.abs(amount * 100 - minorUnits) > 0.000001
    ) {
      return null;
    }

  } else if (currency === "MMK") {
    if (!Number.isInteger(amount)) {
      return null;
    }

    minorUnits = amount;

  } else {
    return null;
  }

  if (
    !Number.isSafeInteger(minorUnits) ||
    minorUnits <= 0
  ) {
    return null;
  }

  return minorUnits;
}

function balanceToMinorUnits(balance, currency) {
  const value = Number(balance ?? 0);

  if (!Number.isFinite(value) || value < 0) {
    return null;
  }

  if (currency === "THB") {
    const minor = Math.round(value * 100);

    if (
      Math.abs(value * 100 - minor) > 0.000001 ||
      !Number.isSafeInteger(minor)
    ) {
      return null;
    }

    return minor;
  }

  if (currency === "MMK") {
    if (
      !Number.isInteger(value) ||
      !Number.isSafeInteger(value)
    ) {
      return null;
    }

    return value;
  }

  return null;
}

function minorUnitsToMoney(value, currency) {
  if (currency === "THB") {
    return Number((value / 100).toFixed(2));
  }

  return value;
}

// ==========================================
// DATE HELPER
// ==========================================

function historyDateToISO(value) {
  if (!value) return null;

  if (typeof value.toDate === "function") {
    return value.toDate().toISOString();
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value.seconds === "number") {
    return new Date(
      value.seconds * 1000
    ).toISOString();
  }

  if (typeof value === "string") {
    return value;
  }

  return null;
}

// ==========================================
// AUTHENTICATION
// ==========================================

async function requireAuth(req, res, next) {
  try {
    const authorization =
      req.headers.authorization || "";

    const match = authorization.match(
      /^Bearer\s+(.+)$/i
    );

    if (!match) {
      return sendError(
        res,
        401,
        "Authentication token is required."
      );
    }

    const decodedToken =
      await firebaseAuth.verifyIdToken(match[1]);

    if (!decodedToken.uid) {
      return sendError(
        res,
        401,
        "Invalid login session."
      );
    }

    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email || "",
      emailVerified: decodedToken.email_verified === true,
      admin: decodedToken.admin === true
    };

    req.firebaseAuth = firebaseAuth;

    return next();

  } catch (error) {
    console.error(
      "AUTHENTICATION ERROR:",
      error.message
    );

    return sendError(
      res,
      401,
      "Invalid or expired login session. Please log in again."
    );
  }
}

// ==========================================
// ADMIN AUTHORIZATION
// ==========================================

async function requireAdmin(req, res, next) {
  try {
    if (
      !req.user ||
      req.user.admin !== true ||
      String(req.user.email || "").toLowerCase() !==
        ADMIN_EMAIL.toLowerCase()
    ) {
      return sendError(
        res,
        403,
        "Admin access denied."
      );
    }

    return next();

  } catch (error) {
    console.error("ADMIN AUTH ERROR:", error);

    return sendError(
      res,
      500,
      "Unable to verify admin access."
    );
  }
}

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/api/health", (req, res) => {
  return res.json({
    success: true,
    message: "MYZEN MONEY PRODUCTION WALLET API IS RUNNING",
    transferMode: "WALLET_TO_WALLET",
    presence: "ENABLED",
    timestamp: new Date().toISOString()
  });
});

// ==========================================
// USER PRESENCE / ONLINE HEARTBEAT
// POST /api/presence/heartbeat
// ==========================================

app.post(
  "/api/presence/heartbeat",
  requireAuth,
  async (req, res) => {
    try {
      const userRef = db
        .collection("users")
        .doc(req.user.uid);

      await userRef.set({
        lastSeenAt: FieldValue.serverTimestamp()
      }, {
        merge: true
      });

      return res.json({
        success: true,
        message: "Presence updated."
      });

    } catch (error) {
      console.error(
        "PRESENCE HEARTBEAT ERROR:",
        error
      );

      return sendError(
        res,
        500,
        "Unable to update online status."
      );
    }
  }
);

// ==========================================
// MY WALLET PROFILE
// GET /api/me
// ==========================================

app.get(
  "/api/me",
  requireAuth,
  async (req, res) => {
    try {
      const userRef = db
        .collection("users")
        .doc(req.user.uid);

      const userSnap = await userRef.get();

      if (!userSnap.exists) {
        return sendError(
          res,
          404,
          "Wallet profile not found."
        );
      }

      const profile = userSnap.data();

      if (profile.status !== "approved") {
        return sendError(
          res,
          403,
          "Your account is not approved."
        );
      }

      const country = normalizeCountry(
        profile.country
      );

      if (!country) {
        return sendError(
          res,
          400,
          "Unsupported wallet country."
        );
      }

      const currency = getCurrency(country);

      const balance = Number(profile.balance ?? 0);

      if (
        !Number.isFinite(balance) ||
        balance < 0
      ) {
        return sendError(
          res,
          400,
          "Wallet balance is invalid."
        );
      }

      return res.json({
        success: true,

        profile: {
          uid: req.user.uid,
          name: profile.name || "",
          country,
          currency,
          balance,
          status: profile.status
        }
      });

    } catch (error) {
      console.error("PROFILE API ERROR:", error);

      return sendError(
        res,
        500,
        "Unable to load wallet profile."
      );
    }
  }
);

// ==========================================
// RECEIVE CODE LOOKUP
// POST /api/lookup
// ==========================================

app.post(
  "/api/lookup",
  requireAuth,
  async (req, res) => {
    try {
      const code = String(
        req.body.code || ""
      ).trim();

      if (!/^\d{6}$/.test(code)) {
        return sendError(
          res,
          400,
          "Receive Code must contain exactly 6 digits."
        );
      }

      const senderRef = db
        .collection("users")
        .doc(req.user.uid);

      const senderSnap = await senderRef.get();

      if (!senderSnap.exists) {
        return sendError(
          res,
          404,
          "Your wallet profile was not found."
        );
      }

      const sender = senderSnap.data();

      if (sender.status !== "approved") {
        return sendError(
          res,
          403,
          "Your wallet is not approved."
        );
      }

      const senderCountry = normalizeCountry(
        sender.country
      );

      if (!senderCountry) {
        return sendError(
          res,
          400,
          "Your wallet country is invalid."
        );
      }

      const codeRef = db
        .collection("receiveCodes")
        .doc(code);

      const codeSnap = await codeRef.get();

      if (!codeSnap.exists) {
        return sendError(
          res,
          404,
          "Receive Code not found."
        );
      }

      const codeData = codeSnap.data();

      const recipientUid =
        codeData.uid || codeData.userId || "";

      if (!recipientUid) {
        return sendError(
          res,
          400,
          "Receive Code is not linked to a wallet."
        );
      }

      if (recipientUid === req.user.uid) {
        return sendError(
          res,
          400,
          "You cannot transfer to yourself."
        );
      }

      const recipientRef = db
        .collection("users")
        .doc(recipientUid);

      const recipientSnap = await recipientRef.get();

      if (!recipientSnap.exists) {
        return sendError(
          res,
          404,
          "Recipient wallet was not found."
        );
      }

      const recipient = recipientSnap.data();

      if (recipient.status !== "approved") {
        return sendError(
          res,
          403,
          "Recipient account is not approved."
        );
      }

      const recipientCountry = normalizeCountry(
        recipient.country
      );

      if (
        !recipientCountry ||
        recipientCountry !== senderCountry
      ) {
        return sendError(
          res,
          400,
          "Sender and recipient must use the same country wallet."
        );
      }

      return res.json({
        success: true,
        message: "Recipient found successfully.",

        recipient: {
          uid: recipientUid,
          name: recipient.name || "",
          country: recipientCountry
        }
      });

    } catch (error) {
      console.error("LOOKUP API ERROR:", error);

      return sendError(
        res,
        500,
        "Unable to find recipient."
      );
    }
  }
);

// ==========================================
// REAL WALLET TRANSFER
// POST /api/transfer
// ==========================================

app.post(
  "/api/transfer",
  requireAuth,
  async (req, res) => {
    try {
      const code = String(
        req.body.code || ""
      ).trim();

      const recipientUid = String(
        req.body.recipientUid || ""
      ).trim();

      const currency = String(
        req.body.currency || ""
      ).trim().toUpperCase();

      const amount = req.body.amount;

      const transferId = String(
        req.body.transferId || ""
      ).trim();

      const note = String(
        req.body.note || ""
      ).trim().slice(0, 200);

      if (!/^\d{6}$/.test(code)) {
        return sendError(
          res,
          400,
          "Invalid Receive Code."
        );
      }

      if (
        !recipientUid ||
        recipientUid.length > 128
      ) {
        return sendError(
          res,
          400,
          "Invalid recipient account."
        );
      }

      const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

      if (!uuidPattern.test(transferId)) {
        return sendError(
          res,
          400,
          "Invalid transfer ID."
        );
      }

      if (
        currency !== "THB" &&
        currency !== "MMK"
      ) {
        return sendError(
          res,
          400,
          "Unsupported currency."
        );
      }

      const amountMinor = moneyToMinorUnits(
        amount,
        currency
      );

      if (amountMinor === null) {
        return sendError(
          res,
          400,
          "Invalid transfer amount."
        );
      }

      if (recipientUid === req.user.uid) {
        return sendError(
          res,
          400,
          "You cannot transfer to yourself."
        );
      }

      const senderRef = db
        .collection("users")
        .doc(req.user.uid);

      const recipientRef = db
        .collection("users")
        .doc(recipientUid);

      const codeRef = db
        .collection("receiveCodes")
        .doc(code);

      const transferRef = db
        .collection("walletTransfers")
        .doc(transferId);

      const senderLedgerRef = db
        .collection("walletLedger")
        .doc(transferId + "_DEBIT");

      const recipientLedgerRef = db
        .collection("walletLedger")
        .doc(transferId + "_CREDIT");

      const result = await db.runTransaction(
        async (transaction) => {

          const existingTransferSnap =
            await transaction.get(transferRef);

          if (existingTransferSnap.exists) {
            const existing = existingTransferSnap.data();

            const sameRequest =
              existing.senderUid === req.user.uid &&
              existing.recipientUid === recipientUid &&
              existing.code === code &&
              existing.amount === amount &&
              existing.currency === currency;

            if (!sameRequest) {
              throw new Error("DUPLICATE_TRANSFER_ID");
            }

            if (existing.status !== "completed") {
              throw new Error("TRANSFER_NOT_COMPLETED");
            }

            return {
              transferId,
              amount: existing.amount,
              currency: existing.currency,
              senderBalance: existing.senderBalanceAfter,
              recipientBalance: existing.recipientBalanceAfter,
              alreadyProcessed: true
            };
          }

          const senderSnap =
            await transaction.get(senderRef);

          const recipientSnap =
            await transaction.get(recipientRef);

          const codeSnap =
            await transaction.get(codeRef);

          if (!senderSnap.exists) {
            throw new Error("SENDER_NOT_FOUND");
          }

          const sender = senderSnap.data();

          if (sender.status !== "approved") {
            throw new Error("SENDER_NOT_APPROVED");
          }

          if (!recipientSnap.exists) {
            throw new Error("RECIPIENT_NOT_FOUND");
          }

          const recipient = recipientSnap.data();

          if (recipient.status !== "approved") {
            throw new Error("RECIPIENT_NOT_APPROVED");
          }

          if (!codeSnap.exists) {
            throw new Error("RECEIVE_CODE_NOT_FOUND");
          }

          const codeData = codeSnap.data();

          const linkedUid =
            codeData.uid || codeData.userId || "";

          if (linkedUid !== recipientUid) {
            throw new Error("RECEIVE_CODE_MISMATCH");
          }

          const senderCountry = normalizeCountry(
            sender.country
          );

          const recipientCountry = normalizeCountry(
            recipient.country
          );

          if (
            !senderCountry ||
            senderCountry !== recipientCountry
          ) {
            throw new Error("COUNTRY_MISMATCH");
          }

          const expectedCurrency = getCurrency(
            senderCountry
          );

          if (currency !== expectedCurrency) {
            throw new Error("CURRENCY_MISMATCH");
          }

          const senderBalanceMinor =
            balanceToMinorUnits(sender.balance, currency);

          const recipientBalanceMinor =
            balanceToMinorUnits(recipient.balance, currency);

          if (senderBalanceMinor === null) {
            throw new Error("INVALID_SENDER_BALANCE");
          }

          if (recipientBalanceMinor === null) {
            throw new Error("INVALID_RECIPIENT_BALANCE");
          }

          if (senderBalanceMinor < amountMinor) {
            throw new Error("INSUFFICIENT_BALANCE");
          }

          const newSenderMinor =
            senderBalanceMinor - amountMinor;

          const newRecipientMinor =
            recipientBalanceMinor + amountMinor;

          if (!Number.isSafeInteger(newRecipientMinor)) {
            throw new Error("BALANCE_LIMIT_EXCEEDED");
          }

          const senderBefore = minorUnitsToMoney(
            senderBalanceMinor,
            currency
          );

          const recipientBefore = minorUnitsToMoney(
            recipientBalanceMinor,
            currency
          );

          const senderAfter = minorUnitsToMoney(
            newSenderMinor,
            currency
          );

          const recipientAfter = minorUnitsToMoney(
            newRecipientMinor,
            currency
          );

          transaction.update(senderRef, {
            balance: senderAfter,
            updatedAt: FieldValue.serverTimestamp()
          });

          transaction.update(recipientRef, {
            balance: recipientAfter,
            updatedAt: FieldValue.serverTimestamp()
          });

          transaction.set(transferRef, {
            transferId,

            senderUid: req.user.uid,
            recipientUid,

            senderName: sender.name || "",
            recipientName: recipient.name || "",

            code,

            amount,
            currency,
            note,

            type: "wallet_transfer",
            mode: "PRODUCTION",
            demo: false,

            status: "completed",

            senderBalanceBefore: senderBefore,
            senderBalanceAfter: senderAfter,

            recipientBalanceBefore: recipientBefore,
            recipientBalanceAfter: recipientAfter,

            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp()
          });

          transaction.set(senderLedgerRef, {
            ledgerId: transferId + "_DEBIT",
            transferId,

            uid: req.user.uid,
            counterpartyUid: recipientUid,

            direction: "debit",
            amount,
            currency,

            balanceBefore: senderBefore,
            balanceAfter: senderAfter,

            status: "completed",

            createdAt: FieldValue.serverTimestamp()
          });

          transaction.set(recipientLedgerRef, {
            ledgerId: transferId + "_CREDIT",
            transferId,

            uid: recipientUid,
            counterpartyUid: req.user.uid,

            direction: "credit",
            amount,
            currency,

            balanceBefore: recipientBefore,
            balanceAfter: recipientAfter,

            status: "completed",

            createdAt: FieldValue.serverTimestamp()
          });

          return {
            transferId,
            amount,
            currency,

            senderBalance: senderAfter,
            recipientBalance: recipientAfter,

            alreadyProcessed: false
          };
        }
      );

      console.log(

        "WALLET TRANSFER SUCCESS:",
        result.transferId,
        "SENDER:",
        req.user.uid,
        "RECIPIENT:",
        recipientUid,
        "AMOUNT:",
        result.amount,
        result.currency
      );

      if (!result.alreadyProcessed) {
        await createUserNotification({
          db,
          FieldValue,
          uid: req.user.uid,
          title: "Wallet Transfer Sent",
          body: `You sent ${result.amount} ${result.currency} successfully.`,
          type: "wallet_transfer_sent",
          referenceId: result.transferId
        });

        await createUserNotification({
          db,
          FieldValue,
          uid: recipientUid,
          title: "Wallet Transfer Received",
          body: `You received ${result.amount} ${result.currency}.`,
          type: "wallet_transfer_received",
          referenceId: result.transferId
        });
      }


      return res.json({
        success: true,

        message: result.alreadyProcessed
          ? "Transfer was already completed."
          : "Wallet transfer completed successfully.",

        transfer: result
      });

    } catch (error) {
      console.error(
        "WALLET TRANSFER ERROR:",
        error
      );

      const errorMessages = {
        DUPLICATE_TRANSFER_ID:
          "This transfer ID has already been used for another request.",

        TRANSFER_NOT_COMPLETED:
          "This transfer is not completed. Please contact support.",

        SENDER_NOT_FOUND:
          "Sender wallet not found.",

        SENDER_NOT_APPROVED:
          "Sender account is not approved.",

        RECIPIENT_NOT_FOUND:
          "Recipient wallet not found.",

        RECIPIENT_NOT_APPROVED:
          "Recipient account is not approved.",

        RECEIVE_CODE_NOT_FOUND:
          "Receive Code not found.",

        RECEIVE_CODE_MISMATCH:
          "Receive Code does not match the recipient.",

        COUNTRY_MISMATCH:
          "Sender and recipient must use the same country wallet.",

        CURRENCY_MISMATCH:
          "Currency does not match the wallet country.",

        INVALID_SENDER_BALANCE:
          "Sender balance is invalid.",

        INVALID_RECIPIENT_BALANCE:
          "Recipient balance is invalid.",

        INSUFFICIENT_BALANCE:
          "Insufficient wallet balance.",

        BALANCE_LIMIT_EXCEEDED:
          "Recipient wallet balance limit exceeded."
      };

      const message = errorMessages[error.message];

      if (message) {
        const status =
          error.message === "INSUFFICIENT_BALANCE" ? 400 :
          error.message === "SENDER_NOT_FOUND" ? 404 :
          error.message === "RECIPIENT_NOT_FOUND" ? 404 :
          error.message === "RECEIVE_CODE_NOT_FOUND" ? 404 :
          error.message === "SENDER_NOT_APPROVED" ? 403 :
          error.message === "RECIPIENT_NOT_APPROVED" ? 403 :
          400;

        return sendError(
          res,
          status,
          message,
          error.message
        );
      }

      return sendError(
        res,
        500,
        "Transfer failed. Please try again."
      );
    }
  }
);

// ==========================================
// DEPOSIT ROUTES
// ==========================================

const createDepositRoutes = require("./deposit-routes");

app.use(
  "/api",
  createDepositRoutes({
    db,
    FieldValue,
    requireAuth
  })
);


// ==========================================

// WITHDRAWAL ROUTES
const createWithdrawRoutes = require('./withdraw-routes');
app.use('/api', createWithdrawRoutes({ db, FieldValue, authMiddleware: requireAuth }));

// NOTIFICATION ROUTES
const createNotificationRoutes = require("./notification-routes");

app.use(
  "/api",
  createNotificationRoutes({
    db,
    FieldValue,
    authMiddleware: requireAuth,
    requireAdmin
  })
);

// PUSH NOTIFICATION TOKEN ROUTES
const createPushRoutes = require('./push-routes');

app.use('/api', createPushRoutes({ db, FieldValue, authMiddleware: requireAuth }));

// SETTINGS ROUTES
const createSettingsRoutes = require('./settings-routes');

app.use('/api', createSettingsRoutes({ db, requireAuth }));

// USER TRANSACTION HISTORY
// GET /api/history/my
// ==========================================

app.get(
  "/api/history/my",
  requireAuth,
  async (req, res) => {
    try {
      const uid = req.user.uid;

      const [
        ledgerSnap,
        depositSnap,
        internationalSnap,
        withdrawalSnap
      ] = await Promise.all([
        db.collection("walletLedger")
          .where("uid", "==", uid)
          .limit(200)
          .get(),

        db.collection("depositRequests")
          .where("uid", "==", uid)
          .limit(100)
          .get(),

        db.collection("internationalTransfers")
          .where("senderUid", "==", uid)
          .limit(100)
          .get(),
        db.collection("withdrawalRequests")
          .where("userId", "==", uid)
          .limit(100)
          .get()
      ]);

      const transactions = [];

      const depositLedgerReferences = new Set();
      const internationalLedgerReferences = new Set();

      // Original international transfer status lookup.
      const internationalTransferMap = new Map();
      internationalSnap.forEach((doc) => {
        internationalTransferMap.set(doc.id, doc.data());
      });

      const withdrawalMap = new Map();
      withdrawalSnap.forEach((doc) => {
        withdrawalMap.set(doc.id, doc.data());
      });

      // ==========================================
      // WALLET LEDGER
      // ==========================================

      ledgerSnap.forEach((doc) => {
        const data = doc.data();

        const referenceId =
          data.referenceId ||
          data.transferId ||
          "";

        const withdrawal = withdrawalMap.get(referenceId) || null;

        let type = String(data.type || "").toLowerCase();

        if (!type && data.transferId) {
          type = "wallet_transfer";
        }

        if (!type) {
          type = "transaction";
        }

        // Detect international refund
        const isInternationalRefund =
          type === "international_transfer_refund" ||
          (
            doc.id.startsWith("international_") &&
            doc.id.endsWith("_REFUND")
          );

        if (isInternationalRefund) {
          type = "international_transfer_refund";
        }

        if (type === "deposit") {
          if (referenceId) {
            depositLedgerReferences.add(referenceId);
          }
        }

        if (
          type.includes("international") ||
          doc.id.startsWith("international_")
        ) {
          if (referenceId) {
            internationalLedgerReferences.add(referenceId);
          }

          if (data.transferId) {
            internationalLedgerReferences.add(
              data.transferId
            );
          }

          const internationalId = doc.id
            .replace(/^international_/, "")
            .replace(/_(DEBIT|REFUND)$/, "");

          if (internationalId !== doc.id) {
            internationalLedgerReferences.add(
              internationalId
            );
          }
        }

        // Refund history displays rejected,
        // but actual wallet ledger remains unchanged.
        let originalTransfer = null;

        let historyStatus = isInternationalRefund
          ? "rejected"
          : (data.status || "completed");

        if (!isInternationalRefund && (type.includes("international") || doc.id.startsWith("international_"))) {
          const internationalId = doc.id.replace(/^international_/, "").replace(/_(DEBIT|REFUND)$/, "");
          originalTransfer =
            internationalTransferMap.get(referenceId) ||
            internationalTransferMap.get(data.transferId || "") ||
            internationalTransferMap.get(internationalId) ||
            null;
          if (originalTransfer) {
            historyStatus = originalTransfer.status || "pending";
          }
        }

        transactions.push({
          id: doc.id,
          referenceId,
          type,
          direction: data.direction || "",
          amount: Number(data.amount || 0),
          currency: data.currency || "",
          fee: Number(
            data.cryptoFeeAudit?.feeAmount ??
            data.btcPricing?.feeAmount ??
            data.feeAmount ??
            data.fee ??
            0
          ),
          btcPricing: data.btcPricing || null,
          cryptoFeeAudit:
            data.cryptoFeeAudit || data.btcPricing || null,
          cryptoCoin: data.cryptoCoin || "",
          cryptoNetwork: data.cryptoNetwork || "",
          cryptoAmount: Number(data.cryptoAmount || 0),
          sendAmount: Number(originalTransfer?.sendAmount ?? data.amount ?? 0),
          sendCurrency: originalTransfer?.sendCurrency || data.currency || "",
          receiveAmount: Number(originalTransfer?.receiveAmount || 0),
          receiveCurrency: originalTransfer?.receiveCurrency || "",
          exchangeRate: originalTransfer?.exchangeRate ?? null,

          senderName: originalTransfer?.senderName || "",
          recipientName: originalTransfer?.recipientName || "",
          recipientBank: originalTransfer?.recipientBank || "",
          bankName: withdrawal?.bankName || "",
          accountName: withdrawal?.accountName || "",
          accountNumber: withdrawal?.accountNumber || originalTransfer?.accountNumber || "",
          recipientPhone: originalTransfer?.recipientPhone || "",
          fromCountry: originalTransfer?.fromCountry || "",
          toCountry: originalTransfer?.toCountry || "",
          note: originalTransfer?.note || "",
          balanceBefore: data.balanceBefore ?? null,
          balanceAfter: data.balanceAfter ?? null,
          status: historyStatus,
          counterpartyUid: data.counterpartyUid || "",
          createdAt: historyDateToISO(data.createdAt)
        });
      });

      // ==========================================
      // DEPOSIT REQUESTS
      // ==========================================

      depositSnap.forEach((doc) => {
        if (depositLedgerReferences.has(doc.id)) {
          return;
        }

        const data = doc.data();

        transactions.push({
          id: doc.id,
          referenceId: doc.id,
          type: "deposit",
          direction: "credit",
          amount: Number(data.amount || 0),
          currency: data.currency || "",
          status: data.status || "pending",
          methodName: data.methodName || "",
          createdAt: historyDateToISO(data.createdAt)
        });
      });

      // ==========================================
      // INTERNATIONAL TRANSFERS
      // ==========================================

      internationalSnap.forEach((doc) => {
        if (internationalLedgerReferences.has(doc.id)) {
          return;
        }

        const data = doc.data();

        transactions.push({
          id: doc.id,
          referenceId: doc.id,
          type: "international_transfer",
          direction: "debit",
          amount: Number(data.sendAmount || 0),
          currency: data.sendCurrency || "",
          sendAmount: Number(data.sendAmount || 0),
          sendCurrency: data.sendCurrency || "",
          receiveAmount: Number(data.receiveAmount || 0),
          receiveCurrency: data.receiveCurrency || "",
          exchangeRate: data.exchangeRate ?? null,

          senderName: data.senderName || "",
          recipientName: data.recipientName || "",
          recipientBank: data.recipientBank || "",
          accountNumber: data.accountNumber || "",
          recipientPhone: data.recipientPhone || "",
          fromCountry: data.fromCountry || "",
          toCountry: data.toCountry || "",
          note: data.note || "",
          status: data.status || "pending",
          createdAt: historyDateToISO(data.createdAt)
        });
      });

      // ==========================================
      // SORT NEWEST FIRST
      // ==========================================

      transactions.sort((a, b) => {
        const dateA = a.createdAt
          ? new Date(a.createdAt).getTime()
          : 0;

        const dateB = b.createdAt
          ? new Date(b.createdAt).getTime()
          : 0;

        return dateB - dateA;
      });

      return res.json({
        success: true,
        count: transactions.length,
        transactions
      });

    } catch (error) {
      console.error(
        "MYZEN HISTORY API ERROR:",
        error
      );

      return sendError(
        res,
        500,
        "Unable to load transaction history."
      );
    }
  }
);



/* ==========================================
   ADMIN USER MANAGEMENT API
========================================== */

// GET /api/admin/users
app.get(
  "/api/admin/users",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      const [userSnapshot, authUsers] = await Promise.all([
        db.collection("users").get(),
        (async () => {
          const users = [];
          let pageToken;

          do {
            const result = await firebaseAuth.listUsers(
              1000,
              pageToken
            );

            users.push(...result.users);
            pageToken = result.pageToken;
          } while (pageToken);

          return users;
        })()
      ]);

      const authMap = new Map(
        authUsers.map(user => [user.uid, user])
      );

      const toISO = value => {
        if (!value) return null;

        const date = typeof value.toDate === "function"
          ? value.toDate()
          : new Date(value);

        return Number.isNaN(date.getTime())
          ? null
          : date.toISOString();
      };

      const now = Date.now();

      const users = userSnapshot.docs.map(doc => {
        const profile = doc.data();
        const authUser = authMap.get(doc.id);

        const lastSeenAt = toISO(profile.lastSeenAt);

        const online = lastSeenAt
          ? now - new Date(lastSeenAt).getTime() < 5 * 60 * 1000
          : false;

        return {
          uid: doc.id,
          name: profile.name || authUser?.displayName || "",
          email: profile.email || authUser?.email || "",
          status: profile.status || "pending",
          online,
          createdAt: toISO(profile.createdAt),
          lastSignInTime: authUser?.metadata?.lastSignInTime || null
        };
      });

      users.sort((a, b) =>
        new Date(b.createdAt || 0) -
        new Date(a.createdAt || 0)
      );

      const stats = {
        totalUsers: users.length,
        activeUsers: users.filter(user => user.online).length,
        approvedUsers: users.filter(
          user => user.status === "approved"
        ).length,
        pendingUsers: users.filter(
          user => user.status === "pending"
        ).length
      };

      return res.json({
        success: true,
        users,
        stats
      });

    } catch (error) {
      console.error("ADMIN USERS ERROR:", error);

      return sendError(
        res,
        500,
        "Unable to load users."
      );
    }
  }
);

// POST /api/admin/users/:uid/approve
app.post(
  "/api/admin/users/:uid/approve",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      const uid = String(req.params.uid || "").trim();

      if (!uid) {
        return sendError(res, 400, "User ID is required.");
      }

      const userRef = db.collection("users").doc(uid);
      const userSnap = await userRef.get();

      if (!userSnap.exists) {
        return sendError(res, 404, "User not found.");
      }

      const profile = userSnap.data();

      if (String(profile.status || "").toLowerCase() !== "pending") {
        return sendError(
          res,
          409,
          "This user is not pending approval."
        );
      }

      await userRef.update({
        status: "approved",
        updatedAt: FieldValue.serverTimestamp()
      });

      return res.json({
        success: true,
        message: "User approved successfully."
      });

    } catch (error) {
      console.error("ADMIN USER APPROVAL ERROR:", error);

      return sendError(
        res,
        500,
        "Unable to approve user."
      );
    }
  }
);



// POST /api/admin/users/:uid/reject
app.post(
  "/api/admin/users/:uid/reject",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      const uid = String(req.params.uid || "").trim();

      if (!uid) {
        return sendError(res, 400, "User ID is required.");
      }

      const userRef = db.collection("users").doc(uid);
      const userSnap = await userRef.get();

      if (!userSnap.exists) {
        return sendError(res, 404, "User not found.");
      }

      const profile = userSnap.data();

      if (String(profile.status || "").toLowerCase() !== "pending") {
        return sendError(
          res,
          409,
          "This user is not pending approval."
        );
      }

      await userRef.update({
        status: "rejected",
        updatedAt: FieldValue.serverTimestamp()
      });

      return res.json({
        success: true,
        message: "User rejected successfully."
      });

    } catch (error) {
      console.error("ADMIN USER REJECTION ERROR:", error);

      return sendError(
        res,
        500,
        "Unable to reject user."
      );
    }
  }
);

// ==========================================
// EMAIL OTP VERIFICATION (RESEND)
// ==========================================

function otpHash(uid, code) {
  const secret = process.env.OTP_HASH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("OTP_HASH_SECRET must be set to a random secret of at least 32 characters.");
  }
  return crypto
    .createHmac("sha256", secret)
    .update(`${uid}:${code}`)
    .digest("hex");
}

function asMillis(value) {
  if (!value) return 0;
  if (typeof value.toMillis === "function") return value.toMillis();
  if (value instanceof Date) return value.getTime();
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

app.post("/api/email-otp/send", requireAuth, async (req, res) => {
  try {
    if (!process.env.RESEND_API_KEY) {
      return sendError(res, 503, "Email service is not configured.");
    }
    if (!process.env.OTP_HASH_SECRET || process.env.OTP_HASH_SECRET.length < 32) {
      return sendError(res, 503, "OTP security is not configured.");
    }
    if (!req.user.email) {
      return sendError(res, 400, "A valid email address is required.");
    }
    if (req.user.emailVerified) {
      return sendError(res, 409, "This email is already verified.");
    }

    const userRef = db.collection("users").doc(req.user.uid);
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
      return sendError(res, 404, "Account profile was not found.");
    }
    const profile = userSnap.data();
    if (String(profile.email || "").toLowerCase() !== req.user.email.toLowerCase()) {
      return sendError(res, 403, "Email address does not match the account profile.");
    }
    if (!["unverified", "pending"].includes(String(profile.status || "").toLowerCase())) {
      return sendError(res, 409, "This account cannot request email verification.");
    }

    const challengeRef = db.collection("emailOtpChallenges").doc(req.user.uid);
    const code = String(crypto.randomInt(100000, 1000000));
    const codeHash = otpHash(req.user.uid, code);
    const now = Date.now();

    const rate = await db.runTransaction(async (tx) => {
      const snap = await tx.get(challengeRef);
      const old = snap.exists ? snap.data() : {};
      const lastSent = asMillis(old.lastSentAt);
      const lockedUntil = asMillis(old.lockedUntil);
      if (lockedUntil > now) {
        return { ok: false, message: "Too many incorrect codes. Please wait 15 minutes before trying again.", retryAfter: Math.ceil((lockedUntil - now) / 1000) };
      }
      if (lastSent && now - lastSent < 60 * 1000) {
        return { ok: false, message: "Please wait before requesting another code.", retryAfter: Math.ceil((60 * 1000 - (now - lastSent)) / 1000) };
      }
      const windowStart = asMillis(old.windowStartedAt);
      const sendCount = windowStart && now - windowStart < 60 * 60 * 1000 ? Number(old.sendCount || 0) : 0;
      if (sendCount >= 5) {
        return { ok: false, message: "You have reached the email code limit. Please try again in one hour." };
      }
      tx.set(challengeRef, {
        codeHash,
        attempts: 0,
        sendCount: sendCount + 1,
        windowStartedAt: sendCount ? old.windowStartedAt : new Date(now),
        lastSentAt: new Date(now),
        expiresAt: new Date(now + 10 * 60 * 1000),
        lockedUntil: null,
        updatedAt: FieldValue.serverTimestamp()
      });
      return { ok: true };
    });

    if (!rate.ok) {
      return res.status(429).json({ success: false, message: rate.message, retryAfter: rate.retryAfter || null });
    }

    const from = process.env.RESEND_FROM_EMAIL || "MYZEN MONEY <no-reply@myzenmoney.app>";
    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from,
        to: [req.user.email],
        subject: "Your MYZEN MONEY verification code",
        html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:28px;color:#222"><h2 style="color:#9a742d">MYZEN MONEY</h2><p>Your email verification code is:</p><div style="font-size:34px;font-weight:800;letter-spacing:9px;padding:18px;background:#f7f1e5;border-radius:12px;text-align:center">${code}</div><p>This code expires in 10 minutes. Do not share it with anyone.</p><p style="color:#777;font-size:12px">If you did not request this code, you can ignore this email.</p></div>`
      })
    });

    if (!emailResponse.ok) {
      const detail = await emailResponse.text().catch(() => "");
      console.error("RESEND EMAIL ERROR:", emailResponse.status, detail.slice(0, 500));
      await challengeRef.set({ emailSendFailed: true, updatedAt: FieldValue.serverTimestamp() }, { merge: true }).catch(() => {});
      return sendError(res, 502, "Unable to send the verification email. Please try again later.");
    }

    return res.json({ success: true, message: "Verification code sent.", expiresInSeconds: 600 });
  } catch (error) {
    console.error("EMAIL OTP SEND ERROR:", error);
    return sendError(res, 500, "Unable to send verification code.");
  }
});

app.post("/api/email-otp/verify", requireAuth, async (req, res) => {
  try {
    if (!process.env.OTP_HASH_SECRET || process.env.OTP_HASH_SECRET.length < 32) {
      return sendError(res, 503, "OTP security is not configured.");
    }
    const code = String(req.body?.code || "").trim();
    if (!/^\d{6}$/.test(code)) {
      return sendError(res, 400, "Enter the 6-digit verification code.");
    }

    const authUser = await firebaseAuth.getUser(req.user.uid);
    if (!authUser.email || authUser.email.toLowerCase() !== req.user.email.toLowerCase()) {
      return sendError(res, 403, "Email address does not match the signed-in account.");
    }
    if (authUser.emailVerified) {
      return res.json({ success: true, message: "Email is already verified." });
    }

    const challengeRef = db.collection("emailOtpChallenges").doc(req.user.uid);
    const suppliedHash = otpHash(req.user.uid, code);
    const now = Date.now();
    const check = await db.runTransaction(async (tx) => {
      const snap = await tx.get(challengeRef);
      if (!snap.exists) return { ok: false, status: 404, message: "No active code found. Please request a new code." };
      const data = snap.data();
      if (asMillis(data.lockedUntil) > now) return { ok: false, status: 429, message: "Too many incorrect codes. Please wait 15 minutes." };
      if (asMillis(data.expiresAt) <= now) {
        tx.delete(challengeRef);
        return { ok: false, status: 410, message: "This code has expired. Please request a new one." };
      }
      const stored = String(data.codeHash || "");
      const matches = /^[a-f0-9]{64}$/i.test(stored) && crypto.timingSafeEqual(Buffer.from(stored, "hex"), Buffer.from(suppliedHash, "hex"));
      if (!matches) {
        const attempts = Number(data.attempts || 0) + 1;
        tx.update(challengeRef, {
          attempts,
          lockedUntil: attempts >= 5 ? new Date(now + 15 * 60 * 1000) : null,
          updatedAt: FieldValue.serverTimestamp()
        });
        return { ok: false, status: attempts >= 5 ? 429 : 400, message: attempts >= 5 ? "Too many incorrect codes. Please wait 15 minutes." : `Incorrect code. ${5 - attempts} attempt(s) remaining.` };
      }
      tx.delete(challengeRef);
      return { ok: true };
    });

    if (!check.ok) {
      return sendError(res, check.status, check.message);
    }

    await firebaseAuth.updateUser(req.user.uid, { emailVerified: true });
    const userRef = db.collection("users").doc(req.user.uid);
    const profileSnap = await userRef.get();
    if (!profileSnap.exists) {
      return sendError(res, 404, "Account profile was not found after verification.");
    }
    if (String(profileSnap.data().status || "").toLowerCase() === "unverified") {
      await userRef.update({
        status: "pending",
        updatedAt: FieldValue.serverTimestamp()
      });
    }

    return res.json({ success: true, message: "Email verified successfully. Your account is waiting for Admin approval." });
  } catch (error) {
    console.error("EMAIL OTP VERIFY ERROR:", error);
    return sendError(res, 500, "Unable to verify the email code.");
  }
});


app.listen(PORT, "0.0.0.0", () => {
  console.log("MYZEN MONEY API LISTENING ON PORT " + PORT);
});
