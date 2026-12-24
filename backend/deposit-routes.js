
"use strict";

const express = require("express");
const multer = require("multer");
const crypto = require("crypto");
const { Readable } = require("stream");
const cloudinary = require("cloudinary").v2;
const { createUserNotification } = require("./notification-helper");

const ADMIN_EMAIL = "tharwaiphyol@gmail.com";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true
});

// ==========================================
// FILE UPLOAD CONFIGURATION
// ==========================================

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1
  },
  fileFilter(req, file, callback) {
    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowed.includes(file.mimetype)) {
      return callback(
        new Error("Only JPG, PNG and WEBP images are allowed.")
      );
    }

    callback(null, true);
  }
});

// ==========================================
// COMMON HELPERS
// ==========================================

function error(res, status, message) {
  return res.status(status).json({
    success: false,
    message
  });
}

function normalizeCountry(value) {
  const country = String(value || "").trim().toLowerCase();

  if (["thailand", "th", "ไทย"].includes(country)) {
    return "Thailand";
  }

  if (["myanmar", "mm", "burma"].includes(country)) {
    return "Myanmar";
  }

  return "";
}

function currencyFor(country) {
  return country === "Thailand"
    ? "THB"
    : country === "Myanmar"
      ? "MMK"
      : "";
}

function toMinor(amount, currency) {
  if (
    typeof amount !== "number" ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) return null;

  if (currency === "THB") {
    const value = Math.round(amount * 100);

    if (Math.abs(amount * 100 - value) > 0.000001) {
      return null;
    }

    return Number.isSafeInteger(value) ? value : null;
  }

  if (
    currency === "MMK" &&
    Number.isSafeInteger(amount)
  ) {
    return amount;
  }

  return null;
}

function fromMinor(value, currency) {
  return currency === "THB"
    ? Number((value / 100).toFixed(2))
    : value;
}

function requireAdmin(req, res, next) {
  if (
    !req.user ||
    String(req.user.email || "").toLowerCase() !== ADMIN_EMAIL ||
    req.user.admin !== true
  ) {
    return error(res, 403, "Admin permission required.");
  }

  next();
}

async function requireApprovedWallet(req, res) {
  const userSnap = await dbForRequest
    .collection("users")
    .doc(req.user.uid)
    .get();

  if (!userSnap.exists || userSnap.data().status !== "approved") {
    error(res, 403, "Approved wallet required.");
    return null;
  }

  return userSnap.data();
}

// ==========================================
// CLOUDINARY - PRIVATE DEPOSIT PROOFS
// ==========================================

function uploadToCloudinary(buffer, requestId) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        resource_type: "image",
        type: "authenticated",
        folder: "myzen-money/deposit-proofs",
        public_id: requestId,
        overwrite: false,
        allowed_formats: ["jpg", "jpeg", "png", "webp"]
      },
      (err, result) => {
        if (err) return reject(err);
        resolve(result);
      }
    );

    Readable.from(buffer).pipe(stream);
  });
}

function deleteCloudinaryAsset(publicId) {
  if (!publicId) return Promise.resolve();

  return cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
    type: "authenticated",
    invalidate: true
  });
}

// ==========================================
// CLOUDINARY - PUBLIC PAYMENT QR IMAGES
// ==========================================

function uploadPaymentQR(buffer, methodId) {
  const safeId = String(methodId)
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 80);

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        resource_type: "image",
        folder: "myzen-money/payment-qrs",
        public_id: `qr_${safeId}`,
        overwrite: true,
        invalidate: true,
        allowed_formats: ["jpg", "jpeg", "png", "webp"]
      },
      (err, result) => {
        if (err) return reject(err);
        resolve(result);
      }
    );

    Readable.from(buffer).pipe(stream);
  });
}

// ==========================================
// EXCHANGE RATE HELPERS
// ==========================================

function validRate(value) {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value > 0 &&
    value <= 1000000000
  );
}

// ==========================================
// ==========================================
// MYZEN MONEY BTC LIVE FIAT RATES
// ==========================================
async function fetchBitcoinFiatRates() {
  const endpoint =
    "https://api.coingecko.com/api/v3/simple/price" +
    "?ids=bitcoin,tether&vs_currencies=thb,mmk&include_last_updated_at=true";

  const apiKey = process.env.COINGECKO_DEMO_API_KEY;

  if (!apiKey || !apiKey.trim()) {
    throw new Error("COINGECKO_API_KEY_MISSING");
  }

  const response = await fetch(endpoint, {
    headers: {
      accept: "application/json",
      "x-cg-demo-api-key": apiKey.trim()
    },
    signal: AbortSignal.timeout(10000)
  });

  if (!response.ok) {
    console.error("COINGECKO CRYPTO RATE HTTP ERROR:", {
      status: response.status,
      statusText: response.statusText
    });
    throw new Error("BTC_RATE_PROVIDER_UNAVAILABLE");
  }

  const data = await response.json();
  const bitcoin = data && data.bitcoin;
  const tether = data && data.tether;

  const btcTHB = Number(bitcoin && bitcoin.thb);
  const btcMMK = Number(bitcoin && bitcoin.mmk);
  const btcUpdatedAt = Number(bitcoin && bitcoin.last_updated_at);

  const usdtTHB = Number(tether && tether.thb);
  const usdtMMK = Number(tether && tether.mmk);
  const usdtUpdatedAt = Number(tether && tether.last_updated_at);

  if (!validRate(btcTHB) || !validRate(btcMMK) ||
      !Number.isFinite(btcUpdatedAt) || btcUpdatedAt <= 0) {
    throw new Error("BTC_RATE_DATA_INVALID");
  }

  if (!validRate(usdtTHB) || !validRate(usdtMMK) ||
      !Number.isFinite(usdtUpdatedAt) || usdtUpdatedAt <= 0) {
    throw new Error("USDT_RATE_DATA_INVALID");
  }

  const now = Math.floor(Date.now() / 1000);
  const btcAgeSeconds = now - btcUpdatedAt;
  const usdtAgeSeconds = now - usdtUpdatedAt;

  if (btcAgeSeconds < -30 || btcAgeSeconds > 180) {
    throw new Error("BTC_RATE_STALE");
  }

  if (usdtAgeSeconds < -30 || usdtAgeSeconds > 180) {
    throw new Error("USDT_RATE_STALE");
  }

  return {
    provider: "CoinGecko",
    rates: {
      THB: btcTHB,
      MMK: btcMMK
    },
    usdtRates: {
      THB: usdtTHB,
      MMK: usdtMMK
    },
    fetchedAt: new Date(btcUpdatedAt * 1000).toISOString(),
    ageSeconds: btcAgeSeconds,
    usdtFetchedAt: new Date(usdtUpdatedAt * 1000).toISOString(),
    usdtAgeSeconds
  };
}
// CREATE ROUTES
// ==========================================

function createDepositRoutes({
  db,
  FieldValue,
  requireAuth
}) {
  const router = express.Router();
  const cryptoPricingRef = db
    .collection("depositSettings")
    .doc("cryptoPricing");

  const settingsRef = db
    .collection("depositSettings")
    .doc("paymentMethods");

  const exchangeRatesRef = db
    .collection("depositSettings")
    .doc("exchangeRates");

// ==========================================
// MYZEN MONEY CRYPTO DEPOSIT API
// ==========================================

const cryptoSettingsRef = db
  .collection("depositSettings")
  .doc("cryptoReceiveMethods");

const cryptoMethodDefaults = [
  { id: "BTC_BITCOIN", coin: "BTC", network: "BITCOIN", enabled: false, address: "", qrUrl: "" },
  { id: "USDT_TRC20", coin: "USDT", network: "TRC20", enabled: false, address: "", qrUrl: "" },
  { id: "USDT_ERC20", coin: "USDT", network: "ERC20", enabled: false, address: "", qrUrl: "" }
];

// ADMIN: Read crypto receive settings
router.get(
  "/admin/crypto/deposit-settings",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      const snap = await cryptoSettingsRef.get();
      const saved = snap.exists ? snap.data().methods || [] : [];

      const methods = cryptoMethodDefaults.map(def => {
        const item = saved.find(m => m.id === def.id) || {};
        return { ...def, ...item };
      });

      return res.json({ success: true, methods });
    } catch (err) {
      console.error("CRYPTO SETTINGS GET:", err);
      return error(res, 500, "Unable to load crypto settings.");
    }
  }
);

// ADMIN: Save crypto receive addresses and enabled status
router.put(
  "/admin/crypto/deposit-settings",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      if (!Array.isArray(req.body.methods)) {
        return error(res, 400, "Invalid crypto methods.");
      }

      const existingSnap = await cryptoSettingsRef.get();
      const existingMethods = existingSnap.exists &&
        Array.isArray(existingSnap.data().methods)
          ? existingSnap.data().methods
          : [];

      const methods = cryptoMethodDefaults.map(def => {
        const input = req.body.methods.find(
          m => m && m.id === def.id
        ) || {};

        const existing = existingMethods.find(
          m => m && m.id === def.id
        ) || {};

        const address = String(input.address || "").trim();

        if (address.length > 200) {
          throw new Error("INVALID_ADDRESS");
        }

        if (typeof input.enabled !== "undefined" &&
            typeof input.enabled !== "boolean") {
          throw new Error("INVALID_ENABLED");
        }

        return {
          ...def,
          address,
          enabled: input.enabled === true && address.length > 0,
          qrUrl: String(existing.qrUrl || "")
        };
      });

      await cryptoSettingsRef.set({
        methods,
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: req.user.uid
      }, { merge: true });

      return res.json({
        success: true,
        message: "Crypto receive settings saved.",
        methods
      });
    } catch (err) {
      if (err.message === "INVALID_ADDRESS" ||
          err.message === "INVALID_ENABLED") {
        return error(res, 400, "Invalid crypto receive settings.");
      }

      console.error("CRYPTO SETTINGS SAVE:", err);
      return error(res, 500, "Unable to save crypto settings.");
    }
  }
);

// ADMIN: Upload crypto QR
router.post(
  "/admin/crypto/deposit-settings/:id/qr",
  requireAuth,
  requireAdmin,
  upload.single("qr"),
  async (req, res) => {
    try {
      const methodId = String(req.params.id || "");
      const allowedIds = cryptoMethodDefaults.map(m => m.id);

      if (!allowedIds.includes(methodId)) {
        return error(res, 400, "Invalid crypto network.");
      }

      if (!req.file) {
        return error(res, 400, "QR image is required.");
      }

      const snap = await cryptoSettingsRef.get();
      const saved = snap.exists ? snap.data().methods || [] : [];

      const methods = cryptoMethodDefaults.map(def => {
        const old = saved.find(m => m.id === def.id) || {};
        return { ...def, ...old };
      });

      const image = await uploadPaymentQR(req.file.buffer, methodId);

      const updated = methods.map(m =>
        m.id === methodId
          ? { ...m, qrUrl: image.secure_url }
          : m
      );

      await cryptoSettingsRef.set({
        methods: updated,
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: req.user.uid
      }, { merge: true });

      return res.json({
        success: true,
        methodId,
        qrUrl: image.secure_url
      });
    } catch (err) {
      console.error("CRYPTO QR UPLOAD:", err);
      return error(res, 500, "Unable to upload crypto QR.");
    }
  }
);

// CUSTOMER: Get enabled crypto deposit networks
router.get(
  "/crypto/deposit/methods",
  requireAuth,
  async (req, res) => {
    try {
      const userSnap = await db.collection("users")
        .doc(req.user.uid).get();

      if (!userSnap.exists ||
          userSnap.data().status !== "approved") {
        return error(res, 403, "Approved wallet required.");
      }

      const snap = await cryptoSettingsRef.get();
      const saved = snap.exists ? snap.data().methods || [] : [];

      const methods = cryptoMethodDefaults
        .map(def => ({
          ...def,
          ...(saved.find(m => m.id === def.id) || {})
        }))
        .filter(m =>
          m.enabled === true &&
          typeof m.address === "string" &&
          m.address.trim().length > 0
        )
        .map(m => ({
          id: m.id,
          coin: m.coin,
          network: m.network,
          address: m.address,
          qrUrl: m.qrUrl || ""
        }));

      return res.json({ success: true, methods });
    } catch (err) {
      console.error("CRYPTO METHODS:", err);
      return error(res, 500, "Unable to load crypto deposit methods.");
    }
  }
);

// CUSTOMER: Submit crypto deposit screenshot
// Screenshot is private evidence. This endpoint NEVER credits wallet balance.
router.post(
  "/crypto/deposits",
  requireAuth,
  upload.single("proof"),
  async (req, res) => {
    let uploadedProof = null;

    try {
      const userSnap = await db.collection("users")
        .doc(req.user.uid).get();

      if (!userSnap.exists ||
          userSnap.data().status !== "approved") {
        return error(res, 403, "Approved wallet required.");
      }

      const user = userSnap.data();
      const body = req.body || {};

      const coin = String(body.coin || "").toUpperCase();
      const network = String(body.network || "").toUpperCase();
      const walletCurrency = String(body.walletCurrency || "").toUpperCase();
      const amountText = String(body.amount ?? "").trim();
      const amount = Number(amountText);
      const validBtcAmount =
        coin !== "BTC" || /^\d+(?:\.\d{1,8})?$/.test(amountText);

      const validNetwork =
        (coin === "BTC" && network === "BITCOIN") ||
        (coin === "USDT" && ["TRC20", "ERC20"].includes(network));

      const userCurrency = currencyFor(normalizeCountry(user.country));

      if (!validNetwork ||
          !["THB", "MMK"].includes(walletCurrency) ||
          walletCurrency !== userCurrency ||
          !validBtcAmount ||
          !Number.isFinite(amount) ||
          amount <= 0 ||
          amount > 1000000000000) {
        return error(res, 400, "Invalid crypto deposit information.");
      }

      if (!req.file) {
        return error(res, 400, "Payment screenshot is required.");
      }

      const methodId = coin === "BTC"
        ? "BTC_BITCOIN"
        : `USDT_${network}`;

      const settingsSnap = await cryptoSettingsRef.get();
      const saved = settingsSnap.exists
        ? settingsSnap.data().methods || []
        : [];

      const method = saved.find(m => m.id === methodId);

      if (!method ||
          method.enabled !== true ||
          !String(method.address || "").trim()) {
        return error(res, 400, "This crypto network is not available.");
      }

      const requestId = crypto.randomBytes(16).toString("hex");

      uploadedProof = await uploadToCloudinary(
        req.file.buffer,
        requestId
      );

      const requestRef = db
        .collection("cryptoDepositRequests")
        .doc(requestId);

      await requestRef.create({
        uid: req.user.uid,
        coin,
        network,
        methodId,
        amount,
        walletCurrency,
        status: "pending",
        verificationStatus: "unverified",
        proof: {
          publicId: uploadedProof.public_id,
          format: uploadedProof.format,
          resourceType: "image",
          storageType: "authenticated"
        },
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
      });

      return res.status(201).json({
        success: true,
        message: "Screenshot submitted. Waiting for blockchain verification.",
        requestId,
        status: "pending",
        walletCredited: false
      });

    } catch (err) {
      if (uploadedProof && uploadedProof.public_id) {
        try {
          await deleteCloudinaryAsset(uploadedProof.public_id);
        } catch (cleanupError) {
          console.error("CRYPTO PROOF CLEANUP:", cleanupError);
        }
      }

      console.error("CRYPTO DEPOSIT SCREENSHOT SUBMIT:", err);
      return error(res, 500, "Unable to submit crypto deposit screenshot.");
    }
  }
);


// ==========================================
// ==========================================
// BTC PRICING AND FEE MANAGEMENT
// ==========================================


// ==========================================
// MYZEN MONEY HISTORICAL MARKET ANALYTICS
// ==========================================

// POST /api/market-analytics/collect
// Called by an external scheduled collector.
router.post("/market-analytics/collect", async (req, res) => {
  try {
    const configuredSecret = String(
      process.env.MARKET_ANALYTICS_SECRET || ""
    );
    const suppliedSecret = String(
      req.headers["x-market-collector-secret"] || ""
    );

    if (!configuredSecret) {
      return res.status(503).json({
        success: false,
        message: "Market collector is not configured."
      });
    }

    const expected = Buffer.from(configuredSecret);
    const supplied = Buffer.from(suppliedSecret);

    if (
      expected.length !== supplied.length ||
      !crypto.timingSafeEqual(expected, supplied)
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid collector authorization."
      });
    }

    const live = await fetchBitcoinFiatRates();
    const nowMs = Date.now();
    const minuteBucket = Math.floor(nowMs / 60000);

    const historyRef = db.collection("marketAnalytics");
    const pointRef = historyRef.doc(String(minuteBucket));

    await pointRef.set({
      capturedAtMs: nowMs,
      btcTHB: live.rates.THB,
      btcMMK: live.rates.MMK,
      usdtTHB: live.usdtRates.THB,
      usdtMMK: live.usdtRates.MMK,
      btcFetchedAt: live.fetchedAt,
      usdtFetchedAt: live.usdtFetchedAt,
      provider: live.provider
    });

    let prunedCount = 0;

    // Prune old records once per hour.
    if (minuteBucket % 60 === 0) {
      const cutoffMs = nowMs - (30 * 24 * 60 * 60 * 1000);

      const oldSnapshot = await historyRef
        .where("capturedAtMs", "<", cutoffMs)
        .limit(400)
        .get();

      if (!oldSnapshot.empty) {
        const batch = db.batch();

        oldSnapshot.docs.forEach(doc => batch.delete(doc.ref));

        await batch.commit();
        prunedCount = oldSnapshot.size;
      }
    }

    return res.json({
      success: true,
      captured: true,
      minuteBucket,
      capturedAt: new Date(nowMs).toISOString(),
      prunedCount
    });
  } catch (err) {
    console.error("MARKET ANALYTICS COLLECT:", err);

    return res.status(503).json({
      success: false,
      message: "Unable to collect market analytics."
    });
  }
});

// GET /api/market-analytics/history?range=24h|7d|30d
router.get(
  "/market-analytics/history",
  requireAuth,
  async (req, res) => {
    try {
      if (!req.user || !req.user.uid) {
        return res.status(401).json({
          success: false,
          message: "Authentication required."
        });
      }

      const userSnap = await db
        .collection("users")
        .doc(req.user.uid)
        .get();

      if (
        !userSnap.exists ||
        userSnap.data().status !== "approved"
      ) {
        return res.status(403).json({
          success: false,
          message: "Approved wallet required."
        });
      }

      const range = String(req.query.range || "24h").toLowerCase();

      const rangeHours = {
        "24h": 24,
        "7d": 24 * 7,
        "30d": 24 * 30
      };

      if (!rangeHours[range]) {
        return res.status(400).json({
          success: false,
          message: "Invalid analytics range."
        });
      }

      const nowMs = Date.now();
      const cutoffMs =
        nowMs - (rangeHours[range] * 60 * 60 * 1000);

      const snapshot = await db
        .collection("marketAnalytics")
        .where("capturedAtMs", ">=", cutoffMs)
        .orderBy("capturedAtMs", "asc")
        .limit(43200)
        .get();

      const points = snapshot.docs.map(doc => {
        const data = doc.data();

        return {
          capturedAtMs: Number(data.capturedAtMs),
          btcTHB: Number(data.btcTHB),
          btcMMK: Number(data.btcMMK),
          usdtTHB: Number(data.usdtTHB),
          usdtMMK: Number(data.usdtMMK)
        };
      });

      return res.json({
        success: true,
        range,
        count: points.length,
        points
      });
    } catch (err) {
      console.error("GET MARKET ANALYTICS HISTORY:", err);

      return res.status(500).json({
        success: false,
        message: "Unable to load market analytics history."
      });
    }
  }
);
// GET /api/crypto/pricing (Approved customers)
router.get(
  "/crypto/pricing",
  requireAuth,
  async (req, res) => {
    try {
      if (!req.user || !req.user.uid) {
        return error(res, 401, "Authentication required.");
      }

      const userSnap = await db
        .collection("users")
        .doc(req.user.uid)
        .get();

      if (!userSnap.exists ||
          userSnap.data().status !== "approved") {
        return error(res, 403, "Approved wallet required.");
      }

      const live = await fetchBitcoinFiatRates();

      return res.json({
        success: true,
        provider: live.provider,
        rates: live.rates,
        usdtRates: live.usdtRates,
        fetchedAt: live.fetchedAt,
        ageSeconds: live.ageSeconds,
        usdtFetchedAt: live.usdtFetchedAt,
        usdtAgeSeconds: live.usdtAgeSeconds
      });

    } catch (err) {
      console.error("GET CUSTOMER BTC PRICING:", err);

      const messages = {
        COINGECKO_API_KEY_MISSING: "BTC rate service is not configured.",
        BTC_RATE_PROVIDER_UNAVAILABLE: "Live BTC rate provider is unavailable.",
        BTC_RATE_DATA_INVALID: "Live BTC/THB or BTC/MMK rate is unavailable.",
        BTC_RATE_STALE: "Live BTC rate is stale. Please refresh later.",
        USDT_RATE_DATA_INVALID: "Live USDT/THB or USDT/MMK rate is unavailable.",
        USDT_RATE_STALE: "Live USDT rate is stale. Please refresh later."
      };

      return error(
        res,
        503,
        messages[err.message] || "Unable to load live BTC pricing."
      );
    }
  }
);
// GET /api/admin/crypto/pricing
router.get(
  "/admin/crypto/pricing",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      const [live, settingsSnap] = await Promise.all([
        fetchBitcoinFiatRates(),
        cryptoPricingRef.get()
      ]);

      const saved = settingsSnap.exists ? settingsSnap.data() : {};

      return res.json({
        success: true,
        provider: live.provider,
        rates: live.rates,
        usdtRates: live.usdtRates,
        fetchedAt: live.fetchedAt,
        ageSeconds: live.ageSeconds,
        usdtFetchedAt: live.usdtFetchedAt,
        usdtAgeSeconds: live.usdtAgeSeconds,
        fees: {
          THB: Number(saved.feePercentTHB || 0),
          MMK: Number(saved.feePercentMMK || 0)
        }
      });
    } catch (err) {
      console.error("GET BTC PRICING:", err);

      const messages = {
        BTC_RATE_PROVIDER_UNAVAILABLE: "Live BTC rate provider is unavailable.",
        BTC_RATE_DATA_INVALID: "Live BTC/THB or BTC/MMK rate is unavailable.",
        BTC_RATE_STALE: "Live BTC rate is stale. Please refresh later.",
        USDT_RATE_DATA_INVALID: "Live USDT/THB or USDT/MMK rate is unavailable.",
        USDT_RATE_STALE: "Live USDT rate is stale. Please refresh later."
      };

      return error(
        res,
        503,
        messages[err.message] || "Unable to load live BTC pricing."
      );
    }
  }
);

// PUT /api/admin/crypto/pricing
router.put(
  "/admin/crypto/pricing",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      const body = req.body || {};
      const feePercentTHB = Number(body.feePercentTHB);
      const feePercentMMK = Number(body.feePercentMMK);

      if (!Number.isFinite(feePercentTHB) ||
          !Number.isFinite(feePercentMMK) ||
          feePercentTHB < 0 || feePercentTHB > 100 ||
          feePercentMMK < 0 || feePercentMMK > 100) {
        return error(res, 400, "Fee percentages must be between 0 and 100.");
      }

      await cryptoPricingRef.set({
        feePercentTHB,
        feePercentMMK,
        updatedBy: req.user.uid,
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true });

      return res.json({
        success: true,
        message: "BTC and USDT crypto fees saved.",
        fees: { THB: feePercentTHB, MMK: feePercentMMK }
      });
    } catch (err) {
      console.error("SAVE CRYPTO PRICING:", err);
      return error(res, 500, "Unable to save BTC pricing fees.");
    }
  }
);
// ADMIN CRYPTO DEPOSIT MANAGEMENT
// ==========================================

// GET /api/admin/crypto/deposits
router.get(
  "/admin/crypto/deposits",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      const snapshot = await db.collection("cryptoDepositRequests")
        .orderBy("createdAt", "desc")
        .limit(100)
        .get();

      const requests = snapshot.docs.map(doc => {
        const item = doc.data();

        return {
          id: doc.id,
          uid: item.uid || "",
          coin: item.coin || "",
          network: item.network || "",
          amount: item.amount || 0,
          walletCurrency: item.walletCurrency || "",
          status: item.status || "pending",
          verificationStatus: item.verificationStatus || "unverified",
          hasProof: Boolean(item.proof && item.proof.publicId),
          txid: item.txid || "",
          creditAmount: item.creditAmount ?? null,
          rejectionReason: item.rejectionReason || "",
          createdAt: item.createdAt && item.createdAt.toDate
            ? item.createdAt.toDate().toISOString()
            : null,
          reviewedAt: item.reviewedAt && item.reviewedAt.toDate
            ? item.reviewedAt.toDate().toISOString()
            : null
        };
      });

      return res.json({ success: true, requests });

    } catch (err) {
      console.error("ADMIN CRYPTO DEPOSIT LIST:", err);
      return error(res, 500, "Unable to load crypto deposit requests.");
    }
  }
);

// GET /api/admin/crypto/deposits/:id/proof
// Return a short-lived URL for authenticated Cloudinary evidence.
router.get(
  "/admin/crypto/deposits/:id/proof",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      const snap = await db.collection("cryptoDepositRequests")
        .doc(req.params.id)
        .get();

      if (!snap.exists) {
        return error(res, 404, "Crypto deposit request not found.");
      }

      const proof = snap.data().proof;

      if (!proof || !proof.publicId || !proof.format) {
        return error(res, 404, "Payment screenshot not found.");
      }

      const url = cloudinary.utils.private_download_url(
        proof.publicId,
        proof.format,
        {
          resource_type: "image",
          type: "authenticated",
          expires_at: Math.floor(Date.now() / 1000) + 300
        }
      );

      return res.json({
        success: true,
        url,
        expiresIn: 300
      });

    } catch (err) {
      console.error("ADMIN CRYPTO PROOF:", err);
      return error(res, 500, "Unable to open payment screenshot.");
    }
  }
);

// POST /api/admin/crypto/deposits/:id/approve
// BTC uses server-calculated live fiat pricing. USDT keeps manual credit.
router.post(
  "/admin/crypto/deposits/:id/approve",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      const body = req.body || {};
      const txid = String(body.txid || "").trim().toLowerCase();
      const manualCreditAmount = Number(body.creditAmount);

      if (body.verifiedOnChain !== true) {
        return error(res, 400, "On-chain verification confirmation is required.");
      }

      if (!/^[a-f0-9]{64}$/.test(txid)) {
        return error(res, 400, "TXID must contain exactly 64 hexadecimal characters.");
      }

      const requestRef = db.collection("cryptoDepositRequests")
        .doc(req.params.id);

      // Read request and obtain external pricing BEFORE Firestore transaction.
      const initialSnap = await requestRef.get();

      if (!initialSnap.exists) {
        return error(res, 404, "Crypto deposit not found.");
      }

      const initialDeposit = initialSnap.data();
      let btcPricing = null;
      let cryptoFeeSettings = null;

      if (initialDeposit.coin === "BTC" &&
          initialDeposit.status !== "approved") {
        const initialCurrency = String(
          initialDeposit.walletCurrency || ""
        ).toUpperCase();

        if (!["THB", "MMK"].includes(initialCurrency)) {
          return error(res, 400, "Invalid BTC wallet currency.");
        }

        const [live, pricingSnap] = await Promise.all([
          fetchBitcoinFiatRates(),
          cryptoPricingRef.get()
        ]);

        const savedPricing = pricingSnap.exists
          ? pricingSnap.data()
          : {};

        const feePercent = Number(
          initialCurrency === "THB"
            ? savedPricing.feePercentTHB ?? 0
            : savedPricing.feePercentMMK ?? 0
        );

        if (!Number.isFinite(feePercent) ||
            feePercent < 0 || feePercent > 100) {
          return error(res, 503, "BTC fee configuration is invalid.");
        }

        const btcAmount = Number(initialDeposit.amount);
        const exchangeRate = live.rates[initialCurrency];

        if (!Number.isFinite(btcAmount) || btcAmount <= 0 ||
            !validRate(exchangeRate)) {
          return error(res, 400, "Invalid BTC amount or exchange rate.");
        }

        const factor = initialCurrency === "THB" ? 100 : 1;
        const grossMinor = Math.floor(
          btcAmount * exchangeRate * factor
        );

        if (!Number.isSafeInteger(grossMinor) || grossMinor <= 0) {
          return error(res, 400, "Calculated BTC deposit amount is invalid.");
        }

        // Round fee upward to avoid crediting more than the configured net.
        const feeMinor = Math.ceil(grossMinor * feePercent / 100);
        const netMinor = grossMinor - feeMinor;

        if (!Number.isSafeInteger(feeMinor) ||
            !Number.isSafeInteger(netMinor) || netMinor <= 0) {
          return error(res, 400, "BTC net wallet credit must be greater than zero.");
        }

        btcPricing = {
          provider: live.provider,
          fetchedAt: live.fetchedAt,
          exchangeRate,
          feePercent,
          grossMinor,
          feeMinor,
          netMinor,
          currency: initialCurrency,
          factor,
          btcAmount
        };
      } else if (
        initialDeposit.coin === "USDT" &&
        initialDeposit.status !== "approved"
      ) {
        const initialCurrency = String(
          initialDeposit.walletCurrency || ""
        ).toUpperCase();

        if (!["THB", "MMK"].includes(initialCurrency)) {
          return error(res, 400, "Invalid USDT wallet currency.");
        }

        const pricingSnap = await cryptoPricingRef.get();
        const savedPricing = pricingSnap.exists
          ? pricingSnap.data()
          : {};

        const feePercent = Number(
          initialCurrency === "THB"
            ? savedPricing.feePercentTHB ?? 0
            : savedPricing.feePercentMMK ?? 0
        );

        if (!Number.isFinite(feePercent) ||
            feePercent < 0 || feePercent > 100) {
          return error(res, 503, "USDT fee configuration is invalid.");
        }

        cryptoFeeSettings = {
          currency: initialCurrency,
          feePercent
        };
      }

      const result = await db.runTransaction(async transaction => {
        const requestSnap = await transaction.get(requestRef);

        if (!requestSnap.exists) {
          throw new Error("CRYPTO_DEPOSIT_NOT_FOUND");
        }

        const deposit = requestSnap.data();

        if (deposit.status === "approved") {
          return {
            alreadyProcessed: true,
            creditAmount: deposit.creditAmount,
            currency: deposit.walletCurrency,
            balanceAfter: deposit.balanceAfter,
            btcPricing: deposit.btcPricing || null,
            cryptoFeeAudit:
              deposit.cryptoFeeAudit || deposit.btcPricing || null
          };
        }

        if (deposit.status !== "pending") {
          throw new Error("CRYPTO_DEPOSIT_NOT_PENDING");
        }

        if (!deposit.proof || !deposit.proof.publicId) {
          throw new Error("CRYPTO_PROOF_MISSING");
        }

        const userRef = db.collection("users").doc(deposit.uid);
        const ledgerRef = db.collection("walletLedger")
          .doc(`crypto_deposit_${requestRef.id}`);

        const normalizedCurrency = String(
          deposit.walletCurrency || ""
        ).toUpperCase();

        const txidHash = crypto.createHash("sha256")
          .update(txid)
          .digest("hex");

        const txidRef = db.collection("cryptoDepositTxids")
          .doc(txidHash);

        const userSnap = await transaction.get(userRef);
        const ledgerSnap = await transaction.get(ledgerRef);
        const txidSnap = await transaction.get(txidRef);

        if (!userSnap.exists) {
          throw new Error("USER_NOT_FOUND");
        }

        if (ledgerSnap.exists) {
          throw new Error("LEDGER_ALREADY_EXISTS");
        }

        if (txidSnap.exists) {
          throw new Error("DUPLICATE_CRYPTO_TXID");
        }

        const user = userSnap.data();

        if (user.status !== "approved") {
          throw new Error("USER_NOT_APPROVED");
        }

        const country = normalizeCountry(user.country);
        const currency = currencyFor(country);

        if (!currency ||
            currency !== normalizedCurrency ||
            currency !== deposit.walletCurrency) {
          throw new Error("CRYPTO_CURRENCY_MISMATCH");
        }

        let amountMinor;
        let btcAudit = null;
        let cryptoFeeAudit = null;

        if (deposit.coin === "BTC") {
          if (!btcPricing ||
              btcPricing.currency !== currency ||
              btcPricing.btcAmount !== Number(deposit.amount)) {
            throw new Error("BTC_PRICING_UNAVAILABLE");
          }

          amountMinor = btcPricing.netMinor;

          btcAudit = {
            provider: btcPricing.provider,
            fetchedAt: btcPricing.fetchedAt,
            exchangeRate: btcPricing.exchangeRate,
            feePercent: btcPricing.feePercent,
            grossCreditAmount: fromMinor(
              btcPricing.grossMinor, currency
            ),
            feeAmount: fromMinor(
              btcPricing.feeMinor, currency
            ),
            netCreditAmount: fromMinor(
              btcPricing.netMinor, currency
            ),
            btcAmount: btcPricing.btcAmount
          };

          cryptoFeeAudit = btcAudit;

        } else if (deposit.coin === "USDT") {
          if (!cryptoFeeSettings ||
              cryptoFeeSettings.currency !== currency) {
            throw new Error("USDT_FEE_SETTINGS_UNAVAILABLE");
          }

          const grossMinor = toMinor(
            manualCreditAmount,
            normalizedCurrency
          );

          if (grossMinor === null ||
              !Number.isSafeInteger(grossMinor) ||
              grossMinor <= 0) {
            throw new Error("INVALID_CRYPTO_CREDIT_AMOUNT");
          }

          const feeMinor = Math.ceil(
            grossMinor * cryptoFeeSettings.feePercent / 100
          );

          const netMinor = grossMinor - feeMinor;

          if (!Number.isSafeInteger(feeMinor) ||
              !Number.isSafeInteger(netMinor) ||
              netMinor <= 0) {
            throw new Error("INVALID_CRYPTO_CREDIT_AMOUNT");
          }

          amountMinor = netMinor;

          cryptoFeeAudit = {
            provider: "admin_manual",
            fetchedAt: null,
            exchangeRate: null,
            feePercent: cryptoFeeSettings.feePercent,
            grossCreditAmount: fromMinor(grossMinor, currency),
            feeAmount: fromMinor(feeMinor, currency),
            netCreditAmount: fromMinor(netMinor, currency),
            usdtAmount: Number(deposit.amount)
          };

        } else {
          amountMinor = toMinor(
            manualCreditAmount,
            normalizedCurrency
          );

          if (amountMinor === null) {
            throw new Error("INVALID_CRYPTO_CREDIT_AMOUNT");
          }
        }

        if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
          throw new Error("INVALID_CRYPTO_CREDIT_AMOUNT");
        }

        const oldBalance = Number(user.balance || 0);
        const oldMinor = currency === "THB"
          ? Math.round(oldBalance * 100)
          : oldBalance;

        if (!Number.isSafeInteger(oldMinor) || oldMinor < 0) {
          throw new Error("INVALID_BALANCE");
        }

        const newMinor = oldMinor + amountMinor;

        if (!Number.isSafeInteger(newMinor)) {
          throw new Error("BALANCE_LIMIT");
        }

        const before = fromMinor(oldMinor, currency);
        const after = fromMinor(newMinor, currency);
        const finalCredit = fromMinor(amountMinor, currency);

        transaction.update(userRef, {
          balance: after,
          updatedAt: FieldValue.serverTimestamp()
        });

        transaction.update(requestRef, {
          status: "approved",
          verificationStatus: "verified",
          txid,
          txidHash,
          creditAmount: finalCredit,
          ...(btcAudit ? { btcPricing: btcAudit } : {}),
          ...(cryptoFeeAudit ? { cryptoFeeAudit } : {}),
          reviewedBy: req.user.uid,
          reviewedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
          balanceAfter: after
        });

        transaction.create(txidRef, {
          requestId: requestRef.id,
          uid: deposit.uid,
          coin: deposit.coin,
          network: deposit.network,
          createdAt: FieldValue.serverTimestamp()
        });

        transaction.create(ledgerRef, {
          ledgerId: `crypto_deposit_${requestRef.id}`,
          uid: deposit.uid,
          direction: "credit",
          type: "crypto_deposit",
          amount: finalCredit,
          currency,
          balanceBefore: before,
          balanceAfter: after,
          referenceId: requestRef.id,
          status: "completed",
          cryptoCoin: deposit.coin,
          cryptoNetwork: deposit.network,
          cryptoAmount: deposit.amount,
          txid,
          ...(btcAudit ? { btcPricing: btcAudit } : {}),
          ...(cryptoFeeAudit ? { cryptoFeeAudit } : {}),
          createdAt: FieldValue.serverTimestamp()
        });

        return {
          alreadyProcessed: false,
          creditAmount: finalCredit,
          currency,
          balanceAfter: after,
          btcPricing: btcAudit,
          cryptoFeeAudit
        };
      });

      return res.json({
        success: true,
        message: result.alreadyProcessed
          ? "Crypto deposit was already approved."
          : "Crypto deposit approved and wallet credited.",
        result
      });

    } catch (err) {
      console.error("APPROVE CRYPTO DEPOSIT:", err);

      const messages = {
        CRYPTO_DEPOSIT_NOT_FOUND: [404, "Crypto deposit not found."],
        CRYPTO_DEPOSIT_NOT_PENDING: [409, "Crypto deposit is not pending."],
        CRYPTO_PROOF_MISSING: [400, "Payment screenshot is missing."],
        INVALID_CRYPTO_CREDIT_AMOUNT: [400, "Invalid credit amount for wallet currency."],
        BTC_PRICING_UNAVAILABLE: [503, "BTC pricing is unavailable or does not match this deposit."],
        USDT_FEE_SETTINGS_UNAVAILABLE: [503, "USDT fee settings are unavailable. Please retry."],
        BTC_RATE_PROVIDER_UNAVAILABLE: [503, "Live BTC rate provider is unavailable."],
        BTC_RATE_DATA_INVALID: [503, "Live BTC/THB or BTC/MMK rate is unavailable."],
        BTC_RATE_STALE: [503, "Live BTC rate is stale. Please refresh and try again."],
        USER_NOT_FOUND: [404, "Wallet user not found."],
        USER_NOT_APPROVED: [403, "Wallet user is not approved."],
        CRYPTO_CURRENCY_MISMATCH: [400, "Deposit currency does not match the wallet."],
        INVALID_BALANCE: [400, "Wallet balance is invalid."],
        BALANCE_LIMIT: [400, "Wallet balance limit exceeded."],
        LEDGER_ALREADY_EXISTS: [409, "Crypto deposit ledger already exists."],
        DUPLICATE_CRYPTO_TXID: [409, "This blockchain TXID has already been used."]
      };

      const result = messages[err.message];

      return result
        ? error(res, result[0], result[1])
        : error(res, 500, "Unable to approve crypto deposit.");
    }
  }
);

// POST /api/admin/crypto/deposits/:id/reject
router.post(
  "/admin/crypto/deposits/:id/reject",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      const requestRef = db.collection("cryptoDepositRequests")
        .doc(req.params.id);

      await db.runTransaction(async transaction => {
        const snap = await transaction.get(requestRef);

        if (!snap.exists) {
          throw new Error("CRYPTO_DEPOSIT_NOT_FOUND");
        }

        const deposit = snap.data();

        if (deposit.status !== "pending") {
          throw new Error("CRYPTO_DEPOSIT_NOT_PENDING");
        }

        transaction.update(requestRef, {
          status: "rejected",
          reviewedBy: req.user.uid,
          reviewedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
          rejectionReason: String(
            req.body?.reason || "Rejected by administrator"
          ).slice(0, 300)
        });
      });

      return res.json({
        success: true,
        message: "Crypto deposit rejected. Wallet balance was not changed."
      });

    } catch (err) {
      console.error("REJECT CRYPTO DEPOSIT:", err);

      const messages = {
        CRYPTO_DEPOSIT_NOT_FOUND: [404, "Crypto deposit not found."],
        CRYPTO_DEPOSIT_NOT_PENDING: [409, "Crypto deposit is not pending."]
      };

      const result = messages[err.message];

      return result
        ? error(res, result[0], result[1])
        : error(res, 500, "Unable to reject crypto deposit.");
    }
  }

);
// END MYZEN MONEY CRYPTO DEPOSIT API



  // ==========================================
  // ADMIN BOOTSTRAP
  // POST /api/admin/bootstrap
  // ==========================================

  router.post(
    "/admin/bootstrap",
    requireAuth,
    async (req, res) => {
      try {
        const secret = process.env.ADMIN_BOOTSTRAP_SECRET;
        const supplied = req.headers["x-admin-bootstrap-secret"];

        if (
          String(req.user.email || "").toLowerCase() !== ADMIN_EMAIL ||
          req.user.emailVerified !== true
        ) {
          return error(res, 403, "Verified admin email required.");
        }

        if (
          !secret ||
          typeof supplied !== "string" ||
          Buffer.byteLength(secret) !== Buffer.byteLength(supplied) ||
          !crypto.timingSafeEqual(
            Buffer.from(secret),
            Buffer.from(supplied)
          )
        ) {
          return error(res, 403, "Invalid bootstrap authorization.");
        }

        const user = await req.firebaseAuth.getUser(req.user.uid);

        if (user.customClaims?.admin === true) {
          return error(res, 409, "Admin is already configured.");
        }

        await req.firebaseAuth.setCustomUserClaims(
          req.user.uid,
          {
            ...(user.customClaims || {}),
            admin: true
          }
        );

        return res.json({
          success: true,
          message: "Admin permission enabled. Sign out and sign in again."
        });

      } catch (err) {
        console.error("ADMIN BOOTSTRAP:", err);
        return error(res, 500, "Admin setup failed.");
      }
    }
  );

  // ==========================================
  // PUBLIC ENABLED PAYMENT METHODS
  // GET /api/deposit/methods
  // ==========================================

  router.get(
    "/deposit/methods",
    requireAuth,
    async (req, res) => {
      try {
        const userSnap = await db
          .collection("users")
          .doc(req.user.uid)
          .get();

        if (
          !userSnap.exists ||
          userSnap.data().status !== "approved"
        ) {
          return error(res, 403, "Approved wallet required.");
        }

        const country = normalizeCountry(
          userSnap.data().country
        );

        const currency = currencyFor(country);

        const snap = await settingsRef.get();

        const methods = snap.exists
          ? snap.data().methods || []
          : [];

        return res.json({
          success: true,
          country,
          currency,
          methods: methods
            .filter(m =>
              m.enabled === true &&
              m.country === country &&
              m.currency === currency
            )
            .map(m => ({
              id: m.id,
              name: m.name,
              accountName: m.accountName,
              accountNumber: m.accountNumber,
              bank: m.bank || "",
              instructions: m.instructions || "",
              qrUrl: m.qrUrl || ""
            }))
        });

      } catch (err) {
        console.error("DEPOSIT METHODS:", err);
        return error(res, 500, "Unable to load payment methods.");
      }
    }
  );

  // ==========================================
  // PUBLIC EXCHANGE RATES
  // GET /api/exchange-rates
  // ==========================================

  router.get(
    "/exchange-rates",
    requireAuth,
    async (req, res) => {
      try {
        const userSnap = await db
          .collection("users")
          .doc(req.user.uid)
          .get();

        if (
          !userSnap.exists ||
          userSnap.data().status !== "approved"
        ) {
          return error(res, 403, "Approved wallet required.");
        }

        const snap = await exchangeRatesRef.get();
        const data = snap.exists ? snap.data() : {};

        return res.json({
          success: true,
          rates: {
            thbToMmk: validRate(data.thbToMmk)
              ? data.thbToMmk
              : null,
            mmkToThb: validRate(data.mmkToThb)
              ? data.mmkToThb
              : null
          }
        });

      } catch (err) {
        console.error("PUBLIC EXCHANGE RATES:", err);
        return error(res, 500, "Unable to load exchange rates.");
      }
    }
  );

  // ==========================================
  // CREATE DEPOSIT REQUEST
  // POST /api/deposits
  // multipart/form-data
  // ==========================================

  router.post(
    "/deposits",
    requireAuth,
    upload.single("proof"),
    async (req, res) => {
      let uploadedPublicId = "";

      try {
        const amount = Number(req.body.amount);
        const methodId = String(req.body.methodId || "").trim();

        const reference = String(
          req.body.transactionId || ""
        ).trim().slice(0, 100);

        const note = String(
          req.body.note || ""
        ).trim().slice(0, 300);

        if (!req.file) {
          return error(res, 400, "Deposit screenshot is required.");
        }

        if (!methodId || methodId.length > 100) {
          return error(res, 400, "Invalid payment method.");
        }

        if (!reference || reference.length < 3) {
          return error(res, 400, "Transaction reference is required.");
        }

        const userRef = db.collection("users").doc(req.user.uid);
        const userSnap = await userRef.get();

        if (!userSnap.exists) {
          return error(res, 404, "Wallet profile not found.");
        }

        const user = userSnap.data();

        if (user.status !== "approved") {
          return error(res, 403, "Your wallet is not approved.");
        }

        const country = normalizeCountry(user.country);
        const currency = currencyFor(country);

        if (!currency) {
          return error(res, 400, "Invalid wallet country.");
        }

        const amountMinor = toMinor(amount, currency);

        if (amountMinor === null) {
          return error(res, 400, "Invalid deposit amount.");
        }

        const settingsSnap = await settingsRef.get();

        const methods = settingsSnap.exists
          ? settingsSnap.data().methods || []
          : [];

        const method = methods.find(m =>
          m.id === methodId &&
          m.enabled === true &&
          m.country === country &&
          m.currency === currency
        );

        if (!method) {
          return error(res, 400, "Payment method is unavailable.");
        }

        const requestRef = db
          .collection("depositRequests")
          .doc();

        const referenceHash = crypto
          .createHash("sha256")
          .update(
            `${country}|${methodId}|${reference.toLowerCase()}`
          )
          .digest("hex");

        const referenceRef = db
          .collection("depositReferences")
          .doc(referenceHash);

        const image = await uploadToCloudinary(
          req.file.buffer,
          requestRef.id
        );

        uploadedPublicId = image.public_id;

        await db.runTransaction(async transaction => {
          const duplicateSnap = await transaction.get(referenceRef);

          if (duplicateSnap.exists) {
            throw new Error("DUPLICATE_REFERENCE");
          }

          transaction.create(referenceRef, {
            requestId: requestRef.id,
            uid: req.user.uid,
            createdAt: FieldValue.serverTimestamp()
          });

          transaction.create(requestRef, {
            uid: req.user.uid,
            userName: user.name || "",
            country,
            currency,
            amount,
            amountMinor,
            methodId,
            methodName: method.name,
            transactionId: reference,
            note,

            proof: {
              publicId: image.public_id,
              format: image.format,
              resourceType: image.resource_type,
              assetType: "authenticated"
            },

            status: "pending",
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp()
          });
        });

        await createUserNotification({
          db,
          FieldValue,
          uid: req.user.uid,
          title: "Bank Deposit Submitted",
          body: `Your ${currency} ${amount} deposit request is waiting for review.`,
          type: "bank_deposit_submitted",
          referenceId: requestRef.id
        });
        return res.status(201).json({
          success: true,
          message: "Deposit request submitted for manual review.",
          requestId: requestRef.id,
          status: "pending"
        });

      } catch (err) {
        if (uploadedPublicId) {
          await deleteCloudinaryAsset(uploadedPublicId)
            .catch(cleanupError =>
              console.error("CLOUDINARY CLEANUP:", cleanupError)
            );
        }

        if (err.message === "DUPLICATE_REFERENCE") {
          return error(
            res,
            409,
            "This transaction reference was already submitted."
          );
        }

        console.error("CREATE DEPOSIT:", err);
        return error(res, 500, "Unable to submit deposit request.");
      }
    }
  );

  // ==========================================
  // MY DEPOSIT HISTORY
  // GET /api/deposits/my
  // ==========================================

  router.get(
    "/deposits/my",
    requireAuth,
    async (req, res) => {
      try {
        const snap = await db
          .collection("depositRequests")
          .where("uid", "==", req.user.uid)
          .limit(100)
          .get();

        const deposits = snap.docs
          .map(doc => {
            const data = doc.data();

            return {
              id: doc.id,
              amount: data.amount,
              currency: data.currency,
              methodName: data.methodName,
              transactionId: data.transactionId,
              status: data.status,
              createdAt: data.createdAt?.toDate?.().toISOString() || null
            };
          })
          .sort((a, b) =>
            String(b.createdAt || "").localeCompare(
              String(a.createdAt || "")
            )
          );

        return res.json({
          success: true,
          deposits
        });

      } catch (err) {
        console.error("MY DEPOSITS:", err);
        return error(res, 500, "Unable to load deposit history.");
      }
    }
  );

  // ==========================================
  // MY PRIVATE DEPOSIT PROOF
  // GET /api/deposits/my/:id/proof
  // ==========================================

  router.get(
    "/deposits/my/:id/proof",
    requireAuth,
    async (req, res) => {
      try {
        const depositId = String(req.params.id || "").trim();

        if (
          !depositId ||
          !/^[A-Za-z0-9_-]{1,150}$/.test(depositId)
        ) {
          return error(res, 400, "Invalid deposit request ID.");
        }

        const snap = await db
          .collection("depositRequests")
          .doc(depositId)
          .get();

        if (!snap.exists) {
          return error(res, 404, "Deposit request not found.");
        }

        const deposit = snap.data();

        if (deposit.uid !== req.user.uid) {
          return error(res, 403, "You cannot view this deposit slip.");
        }

        const proof = deposit.proof;

        if (
          !proof ||
          !proof.publicId ||
          !proof.format ||
          proof.assetType !== "authenticated"
        ) {
          return error(res, 404, "Deposit screenshot not found.");
        }

        const url = cloudinary.utils.private_download_url(
          proof.publicId,
          proof.format,
          {
            resource_type: "image",
            type: "authenticated",
            expires_at: Math.floor(Date.now() / 1000) + 300
          }
        );

        return res.json({
          success: true,
          depositId,
          url,
          expiresInSeconds: 300
        });

      } catch (err) {
        console.error("MY DEPOSIT PROOF:", err);
        return error(
          res,
          500,
          "Unable to retrieve your deposit screenshot."
        );
      }
    }
  );

  // ==========================================
  // ADMIN DEPOSIT LIST
  // GET /api/admin/deposits
  // ==========================================

  router.get(
    "/admin/deposits",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const snap = await db
          .collection("depositRequests")
          .limit(100)
          .get();

        const deposits = snap.docs
          .map(doc => {
            const data = doc.data();

            return {
              id: doc.id,
              uid: data.uid,
              userName: data.userName || "",
              country: data.country,
              currency: data.currency,
              amount: data.amount,
              methodName: data.methodName,
              transactionId: data.transactionId,
              note: data.note || "",
              status: data.status,
              createdAt: data.createdAt?.toDate?.().toISOString() || null
            };
          })
          .sort((a, b) =>
            String(b.createdAt || "").localeCompare(
              String(a.createdAt || "")
            )
          );

        return res.json({
          success: true,
          deposits
        });

      } catch (err) {
        console.error("ADMIN DEPOSITS:", err);
        return error(res, 500, "Unable to load deposit requests.");
      }
    }
  );

  // ==========================================
  // ADMIN VIEW PRIVATE PROOF
  // GET /api/admin/deposits/:id/proof
  // ==========================================

  router.get(
    "/admin/deposits/:id/proof",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const snap = await db
          .collection("depositRequests")
          .doc(req.params.id)
          .get();

        if (!snap.exists) {
          return error(res, 404, "Deposit request not found.");
        }

        const proof = snap.data().proof;

        if (!proof?.publicId || !proof?.format) {
          return error(res, 404, "Screenshot not found.");
        }

        const url = cloudinary.utils.private_download_url(
          proof.publicId,
          proof.format,
          {
            resource_type: "image",
            type: "authenticated",
            expires_at: Math.floor(Date.now() / 1000) + 300
          }
        );

        return res.json({
          success: true,
          url,
          expiresInSeconds: 300
        });

      } catch (err) {
        console.error("ADMIN PROOF:", err);
        return error(res, 500, "Unable to retrieve screenshot.");
      }
    }
  );

  // ==========================================
  // ADMIN APPROVE DEPOSIT
  // POST /api/admin/deposits/:id/approve
  // ==========================================

  router.post(
    "/admin/deposits/:id/approve",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const requestRef = db
          .collection("depositRequests")
          .doc(req.params.id);

        const result = await db.runTransaction(async transaction => {
          const requestSnap = await transaction.get(requestRef);

          if (!requestSnap.exists) {
            throw new Error("DEPOSIT_NOT_FOUND");
          }

          const deposit = requestSnap.data();

          if (deposit.status === "approved") {
            return {
              alreadyProcessed: true,
              amount: deposit.amount,
              currency: deposit.currency
            };
          }

          if (deposit.status !== "pending") {
            throw new Error("DEPOSIT_NOT_PENDING");
          }

          const userRef = db
            .collection("users")
            .doc(deposit.uid);

          const ledgerRef = db
            .collection("walletLedger")
            .doc(`deposit_${requestRef.id}`);

          const userSnap = await transaction.get(userRef);
          const ledgerSnap = await transaction.get(ledgerRef);

          if (!userSnap.exists) {
            throw new Error("USER_NOT_FOUND");
          }

          if (ledgerSnap.exists) {
            throw new Error("LEDGER_ALREADY_EXISTS");
          }

          const user = userSnap.data();

          if (user.status !== "approved") {
            throw new Error("USER_NOT_APPROVED");
          }

          const country = normalizeCountry(user.country);
          const currency = currencyFor(country);

          if (
            country !== deposit.country ||
            currency !== deposit.currency
          ) {
            throw new Error("CURRENCY_MISMATCH");
          }

          const amountMinor = toMinor(
            deposit.amount,
            currency
          );

          const oldBalance = Number(user.balance || 0);

          const oldMinor = currency === "THB"
            ? Math.round(oldBalance * 100)
            : oldBalance;

          if (
            amountMinor === null ||
            !Number.isSafeInteger(oldMinor) ||
            oldMinor < 0
          ) {
            throw new Error("INVALID_BALANCE");
          }

          const newMinor = oldMinor + amountMinor;

          if (!Number.isSafeInteger(newMinor)) {
            throw new Error("BALANCE_LIMIT");
          }

          const before = fromMinor(oldMinor, currency);
          const after = fromMinor(newMinor, currency);

          transaction.update(userRef, {
            balance: after,
            updatedAt: FieldValue.serverTimestamp()
          });

          transaction.update(requestRef, {
            status: "approved",
            reviewedBy: req.user.uid,
            reviewedAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
            balanceAfter: after
          });

          transaction.create(ledgerRef, {
            ledgerId: `deposit_${requestRef.id}`,
            uid: deposit.uid,
            direction: "credit",
            type: "deposit",
            amount: deposit.amount,
            currency,
            balanceBefore: before,
            balanceAfter: after,
            referenceId: requestRef.id,
            status: "completed",
            createdAt: FieldValue.serverTimestamp()
          });

          return {
            alreadyProcessed: false,
            amount: deposit.amount,
            currency,
            balanceAfter: after,
            uid: deposit.uid
          };
        });

        if (!result.alreadyProcessed) {
          await createUserNotification({
            db,
            FieldValue,
            uid: result.uid,
            title: "Bank Deposit Approved",
            body: `Your ${result.currency} ${result.amount} bank deposit has been approved and added to your wallet.`,
            type: "bank_deposit_approved",
            referenceId: requestRef.id
          });
        }

        return res.json({
          success: true,
          message: result.alreadyProcessed
            ? "Deposit was already approved."
            : "Deposit approved successfully.",
          result
        });

      } catch (err) {
        console.error("APPROVE DEPOSIT:", err);

        const messages = {
          DEPOSIT_NOT_FOUND: [404, "Deposit not found."],
          DEPOSIT_NOT_PENDING: [409, "Deposit is not pending."],
          USER_NOT_FOUND: [404, "Wallet user not found."],
          USER_NOT_APPROVED: [403, "Wallet user is not approved."],
          CURRENCY_MISMATCH: [400, "Deposit currency mismatch."],
          INVALID_BALANCE: [400, "Wallet balance is invalid."],
          BALANCE_LIMIT: [400, "Wallet balance limit exceeded."],
          LEDGER_ALREADY_EXISTS: [409, "Deposit ledger already exists."]
        };

        const result = messages[err.message];

        return result
          ? error(res, result[0], result[1])
          : error(res, 500, "Unable to approve deposit.");
      }
    }
  );

  // ==========================================
  // ADMIN REJECT DEPOSIT
  // POST /api/admin/deposits/:id/reject
  // ==========================================

  router.post(
    "/admin/deposits/:id/reject",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const requestRef = db
          .collection("depositRequests")
          .doc(req.params.id);

        const rejectedDeposit = await db.runTransaction(async transaction => {
          const snap = await transaction.get(requestRef);

          if (!snap.exists) {
            throw new Error("DEPOSIT_NOT_FOUND");
          }

          const deposit = snap.data();

          if (deposit.status !== "pending") {
            throw new Error("DEPOSIT_NOT_PENDING");
          }

          const rejectionReason = String(
            req.body.reason || "Rejected by administrator"
          ).slice(0, 300);

          transaction.update(requestRef, {
            status: "rejected",
            reviewedBy: req.user.uid,
            reviewedAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
            rejectionReason
          });

          return {
            uid: deposit.uid,
            currency: deposit.currency,
            amount: deposit.amount,
            rejectionReason
          };
        });

        await createUserNotification({
          db,
          FieldValue,
          uid: rejectedDeposit.uid,
          title: "Bank Deposit Rejected",
          body: `Your ${rejectedDeposit.currency} ${rejectedDeposit.amount} bank deposit was rejected. Reason: ${rejectedDeposit.rejectionReason}`,
          type: "bank_deposit_rejected",
          referenceId: requestRef.id
        });
        return res.json({
          success: true,
          message: "Deposit rejected. Wallet balance was not changed."
        });

      } catch (err) {
        console.error("REJECT DEPOSIT:", err);

        if (err.message === "DEPOSIT_NOT_FOUND") {
          return error(res, 404, "Deposit not found.");
        }

        if (err.message === "DEPOSIT_NOT_PENDING") {
          return error(res, 409, "Deposit is not pending.");
        }

        return error(res, 500, "Unable to reject deposit.");
      }
    }
  );

  // ==========================================
  // ADMIN PAYMENT METHOD CONFIGURATION
  // ==========================================

  router.get(
    "/admin/deposit/methods",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const snap = await settingsRef.get();

        return res.json({
          success: true,
          methods: snap.exists
            ? snap.data().methods || []
            : []
        });

      } catch (err) {
        console.error("ADMIN PAYMENT METHODS:", err);
        return error(res, 500, "Unable to load payment methods.");
      }
    }
  );

  router.put(
    "/admin/deposit/methods",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const methods = req.body.methods;

        if (!Array.isArray(methods) || methods.length > 30) {
          return error(res, 400, "Invalid payment methods list.");
        }

        const oldSnap = await settingsRef.get();

        const oldMethods = oldSnap.exists
          ? oldSnap.data().methods || []
          : [];

        const clean = [];
        const ids = new Set();

        for (const method of methods) {
          const id = String(method.id || "").trim();
          const country = normalizeCountry(method.country);
          const currency = currencyFor(country);

          const name = String(method.name || "").trim();

          const accountName = String(
            method.accountName || ""
          ).trim();

          const accountNumber = String(
            method.accountNumber || ""
          ).trim();

          const instructions = String(
            method.instructions || ""
          ).trim().slice(0, 1000);

          const bank = String(
            method.bank || ""
          ).trim().slice(0, 100);

          if (
            !id ||
            id.length > 100 ||
            ids.has(id) ||
            !country ||
            method.currency !== currency ||
            !name ||
            name.length > 100 ||
            !accountName ||
            accountName.length > 150 ||
            !accountNumber ||
            accountNumber.length > 100
          ) {
            return error(
              res,
              400,
              "Invalid payment method configuration."
            );
          }

          ids.add(id);

          const oldMethod = oldMethods.find(m => m.id === id);

          clean.push({
            id,
            country,
            currency,
            name,
            accountName,
            accountNumber,
            instructions,
            bank,
            enabled: method.enabled === true,
            qrUrl: oldMethod?.qrUrl || "",
            qrPublicId: oldMethod?.qrPublicId || ""
          });
        }

        await settingsRef.set({
          methods: clean,
          updatedAt: FieldValue.serverTimestamp(),
          updatedBy: req.user.uid
        });

        return res.json({
          success: true,
          message: "Payment methods saved.",
          methods: clean
        });

      } catch (err) {
        console.error("SAVE PAYMENT METHODS:", err);
        return error(res, 500, "Unable to save payment methods.");
      }
    }
  );

  // ==========================================
  // ADMIN UPLOAD / REPLACE PAYMENT QR
  // ==========================================

  router.post(
    "/admin/deposit/methods/:id/qr",
    requireAuth,
    requireAdmin,
    upload.single("qr"),
    async (req, res) => {
      try {
        const methodId = String(req.params.id || "").trim();

        if (!methodId || methodId.length > 100) {
          return error(res, 400, "Invalid payment method ID.");
        }

        if (!req.file) {
          return error(res, 400, "QR image is required.");
        }

        const snap = await settingsRef.get();

        const methods = snap.exists
          ? snap.data().methods || []
          : [];

        const methodIndex = methods.findIndex(
          m => m.id === methodId
        );

        if (methodIndex === -1) {
          return error(res, 404, "Payment method not found.");
        }

        const image = await uploadPaymentQR(
          req.file.buffer,
          methodId
        );

        const updatedMethods = [...methods];

        updatedMethods[methodIndex] = {
          ...updatedMethods[methodIndex],
          qrUrl: image.secure_url,
          qrPublicId: image.public_id
        };

        await settingsRef.set(
          {
            methods: updatedMethods,
            updatedAt: FieldValue.serverTimestamp(),
            updatedBy: req.user.uid
          },
          { merge: true }
        );

        return res.json({
          success: true,
          message: "Payment QR uploaded successfully.",
          methodId,
          qrUrl: image.secure_url
        });

      } catch (err) {
        console.error("UPLOAD PAYMENT QR:", err);
        return error(res, 500, "Unable to upload payment QR.");
      }
    }
  );

  // ==========================================
  // ADMIN EXCHANGE RATE MANAGEMENT
  // ==========================================

  router.get(
    "/admin/exchange-rates",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const snap = await exchangeRatesRef.get();
        const data = snap.exists ? snap.data() : {};

        return res.json({
          success: true,
          rates: {
            thbToMmk: validRate(data.thbToMmk)
              ? data.thbToMmk
              : null,
            mmkToThb: validRate(data.mmkToThb)
              ? data.mmkToThb
              : null
          }
        });

      } catch (err) {
        console.error("ADMIN EXCHANGE RATES:", err);
        return error(res, 500, "Unable to load exchange rates.");
      }
    }
  );

  // ==========================================
  // ADMIN SAVE EXCHANGE RATES
  // ==========================================

  router.put(
    "/admin/exchange-rates",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const body = req.body || {};

        const hasThbRate = Object.prototype.hasOwnProperty.call(
          body,
          "thbToMmk"
        );

        const hasMmkRate = Object.prototype.hasOwnProperty.call(
          body,
          "mmkToThb"
        );

        if (!hasThbRate && !hasMmkRate) {
          return error(res, 400, "No exchange rate provided.");
        }

        if (hasThbRate && !validRate(body.thbToMmk)) {
          return error(res, 400, "Invalid THB to MMK rate.");
        }

        if (hasMmkRate && !validRate(body.mmkToThb)) {
          return error(res, 400, "Invalid MMK to THB rate.");
        }

        const updates = {
          updatedAt: FieldValue.serverTimestamp(),
          updatedBy: req.user.uid
        };

        if (hasThbRate) {
          updates.thbToMmk = body.thbToMmk;
        }

        if (hasMmkRate) {
          updates.mmkToThb = body.mmkToThb;
        }

        await exchangeRatesRef.set(updates, { merge: true });

        const savedSnap = await exchangeRatesRef.get();
        const saved = savedSnap.data() || {};

        return res.json({
          success: true,
          message: "Exchange rates saved.",
          rates: {
            thbToMmk: validRate(saved.thbToMmk)
              ? saved.thbToMmk
              : null,
            mmkToThb: validRate(saved.mmkToThb)
              ? saved.mmkToThb
              : null
          }
        });

      } catch (err) {
        console.error("SAVE EXCHANGE RATES:", err);
        return error(res, 500, "Unable to save exchange rates.");
      }
    }
  );

  // ==========================================
  // INTERNATIONAL TRANSFER - USER SUBMIT
  // POST /api/international-transfers
  // ==========================================

  router.post(
    "/international-transfers",
    requireAuth,
    async (req, res) => {
      try {
        const body = req.body || {};

        const idempotencyKey = String(
          body.idempotencyKey || ""
        ).trim();

        if (
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)
        ) {
          return error(res, 400, "Invalid transfer request ID.");
        }

        const sendAmount = body.sendAmount;

        const recipientBank = String(
          body.recipientBank || ""
        ).trim().slice(0, 100);

        const accountNumber = String(
          body.accountNumber || ""
        ).trim().slice(0, 100);

        const recipientName = String(
          body.recipientName || ""
        ).trim().slice(0, 150);

        const recipientPhone = String(
          body.recipientPhone || ""
        ).trim().slice(0, 50);

        const note = String(
          body.note || ""
        ).trim().slice(0, 300);

        if (
          !recipientBank ||
          !accountNumber ||
          !recipientName ||
          !recipientPhone
        ) {
          return error(res, 400, "Please complete recipient information.");
        }

        if (
          recipientBank.length > 100 ||
          accountNumber.length > 100 ||
          recipientName.length > 150 ||
          recipientPhone.length > 50
        ) {
          return error(res, 400, "Recipient information is too long.");
        }

        const userRef = db
          .collection("users")
          .doc(req.user.uid);

        const requestRef = db
          .collection("internationalTransfers")
          .doc(idempotencyKey);

        const debitLedgerRef = db
          .collection("walletLedger")
          .doc(`international_${idempotencyKey}_DEBIT`);

        const result = await db.runTransaction(async transaction => {
          const requestSnap = await transaction.get(requestRef);

          if (requestSnap.exists) {
            const existing = requestSnap.data();

            if (existing.senderUid !== req.user.uid) {
              throw new Error("REQUEST_ID_CONFLICT");
            }

            return {
              alreadySubmitted: true,
              requestId: requestRef.id,
              status: existing.status
            };
          }

          const userSnap = await transaction.get(userRef);
          const ratesSnap = await transaction.get(exchangeRatesRef);

          if (!userSnap.exists) {
            throw new Error("USER_NOT_FOUND");
          }

          const user = userSnap.data();

          if (user.status !== "approved") {
            throw new Error("USER_NOT_APPROVED");
          }

          const fromCountry = normalizeCountry(user.country);
          const sendCurrency = currencyFor(fromCountry);

          if (!sendCurrency) {
            throw new Error("INVALID_COUNTRY");
          }

          const toCountry = fromCountry === "Thailand"
            ? "Myanmar"
            : "Thailand";

          const receiveCurrency = currencyFor(toCountry);

          const sendMinor = toMinor(
            sendAmount,
            sendCurrency
          );

          if (sendMinor === null) {
            throw new Error("INVALID_AMOUNT");
          }

          const rates = ratesSnap.exists
            ? ratesSnap.data()
            : {};

          const exchangeRate = fromCountry === "Thailand"
            ? rates.thbToMmk
            : rates.mmkToThb;

          if (!validRate(exchangeRate)) {
            throw new Error("RATE_UNAVAILABLE");
          }

          const rawReceiveAmount = sendAmount * exchangeRate;

          const receiveAmount = receiveCurrency === "MMK"
            ? Math.round(rawReceiveAmount)
            : Number(rawReceiveAmount.toFixed(2));

          if (
            !Number.isFinite(receiveAmount) ||
            receiveAmount <= 0
          ) {
            throw new Error("INVALID_RECEIVE_AMOUNT");
          }

          const balance = Number(user.balance || 0);

          if (!Number.isFinite(balance) || balance < 0) {
            throw new Error("INVALID_BALANCE");
          }

          const balanceBeforeMinor = sendCurrency === "THB"
            ? Math.round(balance * 100)
            : balance;

          if (
            !Number.isSafeInteger(balanceBeforeMinor) ||
            balanceBeforeMinor < 0 ||
            (
              sendCurrency === "THB" &&
              Math.abs(balance * 100 - balanceBeforeMinor) > 0.000001
            )
          ) {
            throw new Error("INVALID_BALANCE");
          }

          if (balanceBeforeMinor < sendMinor) {
            throw new Error("INSUFFICIENT_BALANCE");
          }

          const balanceAfterMinor =
            balanceBeforeMinor - sendMinor;

          const balanceBefore = fromMinor(
            balanceBeforeMinor,
            sendCurrency
          );

          const balanceAfter = fromMinor(
            balanceAfterMinor,
            sendCurrency
          );

          const senderName = String(
            user.name || user.fullName || ""
          ).trim().slice(0, 150);

          transaction.update(userRef, {
            balance: balanceAfter,
            updatedAt: FieldValue.serverTimestamp()
          });

          transaction.create(requestRef, {
            senderUid: req.user.uid,
            senderName,
            senderEmail: String(req.user.email || ""),
            fromCountry,
            toCountry,
            sendCurrency,
            receiveCurrency,
            sendAmount,
            receiveAmount,
            exchangeRate,
            recipientBank,
            accountNumber,
            recipientName,
            recipientPhone,
            note,
            status: "pending",
            balanceBefore,
            balanceAfter,
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp()
          });

          // IMPORTANT:
          // The transfer is not approved yet.
          // Keep debit ledger status pending until admin review.

          transaction.create(debitLedgerRef, {
            ledgerId: `international_${idempotencyKey}_DEBIT`,
            uid: req.user.uid,
            direction: "debit",
            type: "international_transfer",
            amount: sendAmount,
            currency: sendCurrency,
            balanceBefore,
            balanceAfter,
            referenceId: idempotencyKey,
            status: "pending",
            createdAt: FieldValue.serverTimestamp()
          });

          return {
            alreadySubmitted: false,
            requestId: requestRef.id,
            status: "pending",
            sendAmount,
            sendCurrency,
            receiveAmount,
            receiveCurrency,
            exchangeRate,
            balanceAfter
          };
        });

        if (!result.alreadySubmitted) {
          await createUserNotification({
            db,
            FieldValue,
            uid: req.user.uid,
            title: "International Transfer Submitted",
            body: `Your ${result.sendCurrency} ${result.sendAmount} international transfer is waiting for review.`,
            type: "international_transfer_submitted",
            referenceId: result.requestId
          });
        }

        return res.status(
          result.alreadySubmitted ? 200 : 201
        ).json({
          success: true,
          message: result.alreadySubmitted
            ? "This transfer was already submitted."
            : "International transfer submitted successfully.",
          result
        });

      } catch (err) {
        console.error("INTERNATIONAL TRANSFER SUBMIT:", err);

        const messages = {
          REQUEST_ID_CONFLICT: [409, "Transfer request ID conflict."],
          USER_NOT_FOUND: [404, "Wallet profile not found."],
          USER_NOT_APPROVED: [403, "Approved wallet required."],
          INVALID_COUNTRY: [400, "Invalid wallet country."],
          INVALID_AMOUNT: [400, "Invalid transfer amount."],
          RATE_UNAVAILABLE: [400, "Exchange rate is unavailable."],
          INVALID_RECEIVE_AMOUNT: [400, "Invalid receive amount."],
          INVALID_BALANCE: [400, "Wallet balance is invalid."],
          INSUFFICIENT_BALANCE: [400, "Insufficient wallet balance."]
        };

        const result = messages[err.message];

        return result
          ? error(res, result[0], result[1])
          : error(res, 500, "Unable to submit international transfer.");
      }
    }
  );

  // ==========================================
  // ADMIN - INTERNATIONAL TRANSFER LIST
  // GET /api/admin/international-transfers
  // ==========================================

  router.get(
    "/admin/international-transfers",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const snap = await db
          .collection("internationalTransfers")
          .limit(100)
          .get();

        const transfers = snap.docs
          .map(doc => {
            const data = doc.data();

            return {
              id: doc.id,
              senderUid: data.senderUid,
              senderName: data.senderName || "",
              senderEmail: data.senderEmail || "",
              fromCountry: data.fromCountry,
              toCountry: data.toCountry,
              sendCurrency: data.sendCurrency,
              receiveCurrency: data.receiveCurrency,
              sendAmount: data.sendAmount,
              receiveAmount: data.receiveAmount,
              exchangeRate: data.exchangeRate,
              recipientBank: data.recipientBank,
              accountNumber: data.accountNumber,
              recipientName: data.recipientName,
              recipientPhone: data.recipientPhone,
              note: data.note || "",
              status: data.status,
              createdAt: data.createdAt?.toDate?.().toISOString() || null
            };
          })
          .sort((a, b) =>
            String(b.createdAt || "").localeCompare(
              String(a.createdAt || "")
            )
          );

        return res.json({
          success: true,
          transfers
        });

      } catch (err) {
        console.error("ADMIN INTERNATIONAL TRANSFERS:", err);
        return error(res, 500, "Unable to load international transfers.");
      }
    }
  );

  // ==========================================
  // ADMIN - APPROVE INTERNATIONAL TRANSFER
  // POST /api/admin/international-transfers/:id/approve
  // ==========================================

  router.post(
    "/admin/international-transfers/:id/approve",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const id = String(req.params.id || "");

        if (!/^[A-Za-z0-9_-]{1,150}$/.test(id)) {
          return error(res, 400, "Invalid transfer ID.");
        }

        const requestRef = db
          .collection("internationalTransfers")
          .doc(id);

        const debitLedgerRef = db
          .collection("walletLedger")
          .doc(`international_${id}_DEBIT`);

        const result = await db.runTransaction(async transaction => {
          const snap = await transaction.get(requestRef);
          const ledgerSnap = await transaction.get(debitLedgerRef);

          if (!snap.exists) {
            throw new Error("TRANSFER_NOT_FOUND");
          }

          const transfer = snap.data();

          if (transfer.status === "approved") {
            // Repair the ledger status for an already-approved transfer.
            if (ledgerSnap.exists) {
              transaction.update(debitLedgerRef, {
                status: "approved",
                reviewedBy: req.user.uid,
                reviewedAt: FieldValue.serverTimestamp(),
                updatedAt: FieldValue.serverTimestamp()
              });
            }

            return { alreadyProcessed: true };
          }

          if (transfer.status !== "pending") {
            throw new Error("TRANSFER_NOT_PENDING");
          }

          transaction.update(requestRef, {
            status: "approved",
            reviewedBy: req.user.uid,
            reviewedAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp()
          });

          if (ledgerSnap.exists) {
            transaction.update(debitLedgerRef, {
              status: "approved",
              reviewedBy: req.user.uid,
              reviewedAt: FieldValue.serverTimestamp(),
              updatedAt: FieldValue.serverTimestamp()
            });
          }

          return {
            alreadyProcessed: false,
            senderUid: transfer.senderUid,
            sendAmount: transfer.sendAmount,
            sendCurrency: transfer.sendCurrency
          };
        });

        if (!result.alreadyProcessed) {
          await createUserNotification({
            db,
            FieldValue,
            uid: result.senderUid,
            title: "International Transfer Approved",
            body: `Your ${result.sendCurrency} ${result.sendAmount} international transfer has been approved. Complete the external bank payout manually.`,
            type: "international_transfer_approved",
            referenceId: id
          });
        }

        return res.json({
          success: true,
          message: result.alreadyProcessed
            ? "Transfer was already approved."
            : "Transfer approved. Complete the external bank payout manually.",
          result
        });

      } catch (err) {
        console.error("APPROVE INTERNATIONAL TRANSFER:", err);

        if (err.message === "TRANSFER_NOT_FOUND") {
          return error(res, 404, "Transfer not found.");
        }

        if (err.message === "TRANSFER_NOT_PENDING") {
          return error(res, 409, "Transfer is not pending.");
        }

        return error(res, 500, "Unable to approve transfer.");
      }
    }
  );

  // ==========================================
  // ADMIN - REJECT INTERNATIONAL TRANSFER
  // POST /api/admin/international-transfers/:id/reject
  // Reject = refund sender wallet exactly once.
  // ==========================================

  router.post(
    "/admin/international-transfers/:id/reject",
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const id = String(req.params.id || "");

        if (!/^[A-Za-z0-9_-]{1,150}$/.test(id)) {
          return error(res, 400, "Invalid transfer ID.");
        }

        const reason = String(
          req.body?.reason || "Rejected by administrator"
        ).trim().slice(0, 300);

        const requestRef = db
          .collection("internationalTransfers")
          .doc(id);

        const userRefPlaceholder = null;

        const debitLedgerRef = db
          .collection("walletLedger")
          .doc(`international_${id}_DEBIT`);

        const refundLedgerRef = db
          .collection("walletLedger")
          .doc(`international_${id}_REFUND`);

        const result = await db.runTransaction(async transaction => {
          const requestSnap = await transaction.get(requestRef);

          if (!requestSnap.exists) {
            throw new Error("TRANSFER_NOT_FOUND");
          }

          const transfer = requestSnap.data();

          // Read debit ledger before any transaction writes.
          const debitLedgerSnap = await transaction.get(debitLedgerRef);

          if (transfer.status === "rejected") {
            // Repair old rejected transfers if their debit ledger
            // still contains the previous completed status.
            if (debitLedgerSnap.exists) {
              transaction.update(debitLedgerRef, {
                status: "rejected",
                reviewedBy: req.user.uid,
                reviewedAt: FieldValue.serverTimestamp(),
                updatedAt: FieldValue.serverTimestamp()
              });
            }

            return { alreadyProcessed: true };
          }

          if (transfer.status !== "pending") {
            throw new Error("TRANSFER_NOT_PENDING");
          }

          const userRef = db
            .collection("users")
            .doc(transfer.senderUid);

          const userSnap = await transaction.get(userRef);
          const refundLedgerSnap = await transaction.get(refundLedgerRef);

          if (!userSnap.exists) {
            throw new Error("USER_NOT_FOUND");
          }

          if (refundLedgerSnap.exists) {
            throw new Error("REFUND_ALREADY_EXISTS");
          }

          const user = userSnap.data();

          const currency = transfer.sendCurrency;

          if (
            !["THB", "MMK"].includes(currency) ||
            currencyFor(normalizeCountry(user.country)) !== currency
          ) {
            throw new Error("CURRENCY_MISMATCH");
          }

          const amountMinor = toMinor(
            transfer.sendAmount,
            currency
          );

          const currentBalance = Number(user.balance || 0);

          if (
            amountMinor === null ||
            !Number.isFinite(currentBalance) ||
            currentBalance < 0
          ) {
            throw new Error("INVALID_BALANCE");
          }

          const currentMinor = currency === "THB"
            ? Math.round(currentBalance * 100)
            : currentBalance;

          if (
            !Number.isSafeInteger(currentMinor) ||
            currentMinor < 0 ||
            (
              currency === "THB" &&
              Math.abs(currentBalance * 100 - currentMinor) > 0.000001
            )
          ) {
            throw new Error("INVALID_BALANCE");
          }

          const newMinor = currentMinor + amountMinor;

          if (!Number.isSafeInteger(newMinor)) {
            throw new Error("BALANCE_LIMIT");
          }

          const balanceBefore = fromMinor(currentMinor, currency);
          const balanceAfter = fromMinor(newMinor, currency);

          // Refund sender.
          transaction.update(userRef, {
            balance: balanceAfter,
            updatedAt: FieldValue.serverTimestamp()
          });

          // Mark original transfer rejected.
          transaction.update(requestRef, {
            status: "rejected",
            rejectionReason: reason,
            reviewedBy: req.user.uid,
            reviewedAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
            refundedAmount: transfer.sendAmount,
            refundedCurrency: currency
          });

          // Update original debit ledger to rejected.
          if (debitLedgerSnap.exists) {
            transaction.update(debitLedgerRef, {
              status: "rejected",
              reviewedBy: req.user.uid,
              reviewedAt: FieldValue.serverTimestamp(),
              updatedAt: FieldValue.serverTimestamp()
            });
          }

          // Refund ledger is completed because the refund was processed.
          transaction.create(refundLedgerRef, {
            ledgerId: `international_${id}_REFUND`,
            uid: transfer.senderUid,
            direction: "credit",
            type: "international_transfer_refund",
            amount: transfer.sendAmount,
            currency,
            balanceBefore,
            balanceAfter,
            referenceId: id,
            status: "completed",
            createdAt: FieldValue.serverTimestamp()
          });

          return {
            alreadyProcessed: false,
            senderUid: transfer.senderUid,
            refundedAmount: transfer.sendAmount,
            currency,
            rejectionReason: reason,
            balanceAfter
          };
        });

        if (!result.alreadyProcessed) {
          await createUserNotification({
            db,
            FieldValue,
            uid: result.senderUid,
            title: "International Transfer Rejected",
            body: `Your ${result.currency} ${result.refundedAmount} international transfer was rejected and refunded. Reason: ${result.rejectionReason}`,
            type: "international_transfer_rejected",
            referenceId: id
          });
        }

        return res.json({
          success: true,
          message: result.alreadyProcessed
            ? "Transfer was already rejected and refunded."
            : "Transfer rejected and sender wallet refunded.",
          result
        });

      } catch (err) {
        console.error("REJECT INTERNATIONAL TRANSFER:", err);

        const messages = {
          TRANSFER_NOT_FOUND: [404, "Transfer not found."],
          TRANSFER_NOT_PENDING: [409, "Transfer is not pending."],
          USER_NOT_FOUND: [404, "Sender wallet not found."],
          REFUND_ALREADY_EXISTS: [409, "Refund ledger already exists."],
          CURRENCY_MISMATCH: [400, "Transfer currency mismatch."],
          INVALID_BALANCE: [400, "Wallet balance is invalid."],
          BALANCE_LIMIT: [400, "Wallet balance limit exceeded."]
        };

        const result = messages[err.message];

        return result
          ? error(res, result[0], result[1])
          : error(res, 500, "Unable to reject international transfer.");
      }
    }
  );

  return router;
}

module.exports = createDepositRoutes;
