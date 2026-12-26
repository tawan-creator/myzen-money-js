"use strict";

const express = require("express");
const crypto = require("crypto");

module.exports = function createPushRoutes({
  db,
  FieldValue,
  authMiddleware
}) {
  const router = express.Router();

  function getTokenHash(token) {
    return crypto.createHash("sha256").update(token).digest("hex");
  }

  router.post("/push/register", authMiddleware, async (req, res) => {
    try {
      const token = req.body?.token;

      if (typeof token !== "string" || token.length < 50 || token.length > 4096) {
        return res.status(400).json({
          success: false,
          message: "Invalid push token."
        });
      }

      const uid = req.user.uid;
      const tokenHash = getTokenHash(token);

      await db.collection("users")
        .doc(uid)
        .collection("pushTokens")
        .doc(tokenHash)
        .set({
          token,
          platform: "android-web",
          userAgent: String(req.get("user-agent") || "").slice(0, 500),
          updatedAt: FieldValue.serverTimestamp(),
          createdAt: FieldValue.serverTimestamp()
        }, { merge: true });

      return res.json({ success: true });
    } catch (error) {
      console.error("PUSH REGISTER ERROR:", error);
      return res.status(500).json({ success: false });
    }
  });

  router.post("/push/unregister", authMiddleware, async (req, res) => {
    try {
      const token = req.body?.token;

      if (typeof token !== "string" || token.length < 50 || token.length > 4096) {
        return res.status(400).json({
          success: false,
          message: "Invalid push token."
        });
      }

      const uid = req.user.uid;
      const tokenHash = getTokenHash(token);

      await db.collection("users")
        .doc(uid)
        .collection("pushTokens")
        .doc(tokenHash)
        .delete();

      return res.json({ success: true });
    } catch (error) {
      console.error("PUSH UNREGISTER ERROR:", error);
      return res.status(500).json({ success: false });
    }
  });

  return router;
};
