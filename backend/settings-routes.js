"use strict";

const express = require("express");
const crypto = require("crypto");
const QRCode = require("qrcode");

const router = express.Router();

const COLLECTION = "userSecurity";
const ISSUER = "MYZEN MONEY";

function getEncryptionKey() {
  const value = process.env.TOTP_ENCRYPTION_KEY || "";

  if (!/^[a-f0-9]{64}$/i.test(value)) {
    throw new Error("TOTP_ENCRYPTION_KEY must be a 32-byte hex key.");
  }

  return Buffer.from(value, "hex");
}

function encryptSecret(secret) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    iv
  );

  const encrypted = Buffer.concat([
    cipher.update(secret, "utf8"),
    cipher.final()
  ]);

  return {
    iv: iv.toString("hex"),
    data: encrypted.toString("hex"),
    tag: cipher.getAuthTag().toString("hex")
  };
}

function decryptSecret(record) {
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    Buffer.from(record.iv, "hex")
  );

  decipher.setAuthTag(Buffer.from(record.tag, "hex"));

  return Buffer.concat([
    decipher.update(Buffer.from(record.data, "hex")),
    decipher.final()
  ]).toString("utf8");
}

function base32Encode(buffer) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  let output = "";

  for (const byte of buffer) {
    bits += byte.toString(2).padStart(8, "0");
  }

  for (let i = 0; i < bits.length; i += 5) {
    const chunk = bits.slice(i, i + 5).padEnd(5, "0");
    output += alphabet[parseInt(chunk, 2)];
  }

  return output;
}

function base32Decode(value) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = value.replace(/=+$/g, "").toUpperCase();
  let bits = "";

  for (const char of clean) {
    const index = alphabet.indexOf(char);

    if (index < 0) {
      throw new Error("Invalid TOTP secret.");
    }

    bits += index.toString(2).padStart(5, "0");
  }

  const bytes = [];

  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }

  return Buffer.from(bytes);
}

function generateTotp(secret, timestamp = Date.now()) {
  const counter = Math.floor(timestamp / 1000 / 30);
  const buffer = Buffer.alloc(8);

  buffer.writeBigUInt64BE(BigInt(counter));

  const digest = crypto
    .createHmac("sha1", base32Decode(secret))
    .update(buffer)
    .digest();

  const offset = digest[digest.length - 1] & 0x0f;

  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);

  return String(binary % 1000000).padStart(6, "0");
}

function verifyTotp(secret, token) {
  if (!/^\d{6}$/.test(String(token || ""))) {
    return false;
  }

  const now = Date.now();

  for (const offset of [-30000, 0, 30000]) {
    const expected = generateTotp(secret, now + offset);

    if (
      crypto.timingSafeEqual(
        Buffer.from(expected),
        Buffer.from(String(token))
      )
    ) {
      return true;
    }
  }

  return false;
}

function getUserDoc(db, uid) {
  return db.collection(COLLECTION).doc(uid);
}

function handleError(res, error) {
  console.error("SETTINGS API ERROR:", error.message);

  return res.status(500).json({
    success: false,
    message: "Settings request failed."
  });
}

module.exports = function createSettingsRoutes({
  db,
  requireAuth
}) {
  if (!db || typeof requireAuth !== "function") {
    throw new Error("Settings routes require db and requireAuth.");
  }

  router.get("/settings/2fa/status", requireAuth, async (req, res) => {
    try {
      const snap = await getUserDoc(db, req.user.uid).get();
      const data = snap.exists ? snap.data() : {};

      return res.json({
        success: true,
        enabled: data.twoFactorEnabled === true
      });
    } catch (error) {
      return handleError(res, error);
    }
  });

  router.post("/settings/2fa/setup", requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid;
      const email = req.user.email || uid;
      const doc = getUserDoc(db, uid);
      const snap = await doc.get();

      if (snap.exists && snap.data().twoFactorEnabled === true) {
        return res.status(409).json({
          success: false,
          message: "Two-factor authentication is already enabled."
        });
      }

      const secret = base32Encode(crypto.randomBytes(20));
      const encrypted = encryptSecret(secret);

      const label = encodeURIComponent(`${ISSUER}:${email}`);
      const issuer = encodeURIComponent(ISSUER);

      const uri =
        `otpauth://totp/${label}?secret=${secret}` +
        `&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;

      const qrCode = await QRCode.toDataURL(uri);

      await doc.set({
        pendingTotp: encrypted,
        pendingTotpCreatedAt: new Date().toISOString(),
        twoFactorEnabled: false
      }, { merge: true });

      return res.json({
        success: true,
        qrCode,
        message: "Scan the QR code with your authenticator app, then verify the code."
      });
    } catch (error) {
      return handleError(res, error);
    }
  });

  router.post("/settings/2fa/verify", requireAuth, async (req, res) => {
    try {
      const token = String(req.body?.token || "").trim();

      if (!/^\d{6}$/.test(token)) {
        return res.status(400).json({
          success: false,
          message: "Enter the 6-digit authenticator code."
        });
      }

      const doc = getUserDoc(db, req.user.uid);
      const snap = await doc.get();

      if (!snap.exists || !snap.data().pendingTotp) {
        return res.status(400).json({
          success: false,
          message: "Please start authenticator setup first."
        });
      }

      const data = snap.data();
      const createdAt = Date.parse(data.pendingTotpCreatedAt || "");

      if (!createdAt || Date.now() - createdAt > 10 * 60 * 1000) {
        await doc.set({
          pendingTotp: null,
          pendingTotpCreatedAt: null
        }, { merge: true });

        return res.status(400).json({
          success: false,
          message: "Setup expired. Please start again."
        });
      }

      const secret = decryptSecret(data.pendingTotp);

      if (!verifyTotp(secret, token)) {
        return res.status(400).json({
          success: false,
          message: "Invalid authenticator code."
        });
      }

      await doc.set({
        totpSecret: data.pendingTotp,
        pendingTotp: null,
        pendingTotpCreatedAt: null,
        twoFactorEnabled: true,
        twoFactorEnabledAt: new Date().toISOString()
      }, { merge: true });

      return res.json({
        success: true,
        enabled: true,
        message: "Two-factor authentication enabled."
      });
    } catch (error) {
      return handleError(res, error);
    }
  });

  router.post("/settings/2fa/disable", requireAuth, async (req, res) => {
    try {
      const token = String(req.body?.token || "").trim();
      const doc = getUserDoc(db, req.user.uid);
      const snap = await doc.get();

      if (!snap.exists || snap.data().twoFactorEnabled !== true) {
        return res.status(400).json({
          success: false,
          message: "Two-factor authentication is not enabled."
        });
      }

      const data = snap.data();
      const secret = decryptSecret(data.totpSecret);

      if (!verifyTotp(secret, token)) {
        return res.status(401).json({
          success: false,
          message: "Invalid authenticator code."
        });
      }

      await doc.set({
        totpSecret: null,
        pendingTotp: null,
        pendingTotpCreatedAt: null,
        twoFactorEnabled: false,
        twoFactorDisabledAt: new Date().toISOString()
      }, { merge: true });

      return res.json({
        success: true,
        enabled: false,
        message: "Two-factor authentication disabled."
      });
    } catch (error) {
      return handleError(res, error);
    }
  });

  return router;
};
