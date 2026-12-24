"use strict";

const express = require("express");
const { createUserNotification } = require("./notification-helper");
const router = express.Router();

const ADMIN_EMAIL = "tharwaiphyol@gmail.com";

function fail(res, status, message) {
  return res.status(status).json({ success: false, message });
}

function currencyFor(country) {
  const value = String(country || "").trim().toLowerCase();
  if (["thailand", "th"].includes(value)) return "THB";
  if (["myanmar", "mm", "burma"].includes(value)) return "MMK";
  return "";
}

function minor(amount, currency) {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) return null;
  if (currency === "THB") {
    const n = Math.round(amount * 100);
    return Math.abs(amount * 100 - n) < 0.000001 ? n : null;
  }
  if (currency === "MMK" && Number.isSafeInteger(amount)) return amount;
  return null;
}

function balanceMinor(amount, currency) {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) return null;
  if (currency === "THB") {
    const n = Math.round(amount * 100);
    return Math.abs(amount * 100 - n) < 0.000001 ? n : null;
  }
  if (currency === "MMK" && Number.isSafeInteger(amount)) return amount;
  return null;
}

function major(value, currency) {
  return currency === "THB" ? Number((value / 100).toFixed(2)) : value;
}

function requireAuth(req, res, next) {
  if (!req.user || !req.user.uid || req.user.emailVerified !== true) {
    return fail(res, 401, "Verified login required.");
  }
  next();
}

function requireAdmin(req, res, next) {
  if (
    !req.user ||
    String(req.user.email || "").toLowerCase() !== ADMIN_EMAIL ||
    req.user.admin !== true
  ) {
    return fail(res, 403, "Admin permission required.");
  }
  next();
}

function createWithdrawRouter({ db, FieldValue, authMiddleware }) {
  if (!db || !FieldValue || !authMiddleware) {
    throw new Error("Withdraw router dependencies are missing.");
  }

  // User: create a bank withdrawal request and hold wallet funds.
  router.post("/withdrawals", authMiddleware, requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid;
      const bankName = String(req.body?.bankName || "").trim().slice(0, 100);
      const accountName = String(req.body?.accountName || "").trim().slice(0, 120);
      const accountNumber = String(req.body?.accountNumber || "").replace(/\s+/g, "").slice(0, 50);
      const amount = req.body?.amount;

      if (!bankName || !accountName || !/^[A-Za-z0-9-]{5,50}$/.test(accountNumber)) {
        return fail(res, 400, "Enter valid bank and account details.");
      }

      const userRef = db.collection("users").doc(uid);
      const requestRef = db.collection("withdrawalRequests").doc();
      const result = await db.runTransaction(async tx => {
        const userSnap = await tx.get(userRef);
        if (!userSnap.exists) throw new Error("USER_NOT_FOUND");

        const user = userSnap.data();
        if (user.status !== "approved") {
          throw new Error("USER_NOT_APPROVED");
        }

        const currency = currencyFor(user.country);
        if (!currency) throw new Error("INVALID_COUNTRY");

        const amountMinor = minor(amount, currency);
        if (amountMinor === null) throw new Error("INVALID_AMOUNT");

        const balance = user.balance;
        const balanceMinorValue = balanceMinor(balance, currency);
        if (balanceMinorValue === null) throw new Error("INVALID_BALANCE");
        if (balanceMinorValue < amountMinor) throw new Error("INSUFFICIENT_BALANCE");

        tx.update(userRef, {
          balance: major(balanceMinorValue - amountMinor, currency),
          updatedAt: FieldValue.serverTimestamp()
        });

        tx.create(requestRef, {
          userId: uid,
          userName: String(user.name || ""),
          userEmail: String(user.email || req.user.email || ""),
          country: user.country,
          currency,
          amount: major(amountMinor, currency),
          amountMinor,
          bankName,
          accountName,
          accountNumber,
          status: "pending",
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        });

        tx.create(db.collection("walletLedger").doc(`withdraw_${requestRef.id}_DEBIT`), {
          uid,
          type: "withdraw",
          direction: "debit",
          amount: major(amountMinor, currency),
          currency,
          status: "pending",
          referenceId: requestRef.id,
          description: "Bank withdrawal funds held",
          createdAt: FieldValue.serverTimestamp()
        });

        return { id: requestRef.id, amount: major(amountMinor, currency), currency };
      });

      await createUserNotification({
        db,
        FieldValue,
        uid,
        title: "Withdrawal Submitted",
        body: `Your ${result.currency} ${result.amount} withdrawal request is waiting for review.`,
        type: "withdrawal_submitted",
        referenceId: result.id
      });

      return res.status(201).json({ success: true, message: "Withdrawal request submitted.", withdrawal: result });
    } catch (err) {
      console.error("CREATE WITHDRAWAL:", err);
      const errors = {
        USER_NOT_FOUND: [404, "Wallet profile not found."],
        USER_NOT_APPROVED: [403, "Approved verified wallet required."],
        INVALID_COUNTRY: [400, "Unsupported wallet country."],
        INVALID_AMOUNT: [400, "Invalid amount or decimal places."],
        INVALID_BALANCE: [400, "Wallet balance is invalid."],
        INSUFFICIENT_BALANCE: [400, "Insufficient wallet balance."]
      };
      const item = errors[err.message];
      return item ? fail(res, item[0], item[1]) : fail(res, 500, "Unable to submit withdrawal.");
    }
  });

  // User: view own withdrawal history.
  router.get("/withdrawals/my", authMiddleware, requireAuth, async (req, res) => {
    try {
      const snap = await db.collection("withdrawalRequests")
        .where("userId", "==", req.user.uid).limit(100).get();

      const withdrawals = snap.docs.map(doc => {
        const data = doc.data();
        const accountNumber = String(data.accountNumber || "");
        const { accountNumber: hiddenAccountNumber, ...safeData } = data;
        return {
          id: doc.id,
          ...safeData,
          accountNumberMasked: accountNumber.length > 4
            ? "****" + accountNumber.slice(-4)
            : "****"
        };
      });
      withdrawals.sort((a, b) => {
        const at = a.createdAt?.toMillis?.() || 0;
        const bt = b.createdAt?.toMillis?.() || 0;
        return bt - at;
      });

      return res.json({ success: true, withdrawals });
    } catch (err) {
      console.error("MY WITHDRAWALS:", err);
      return fail(res, 500, "Unable to load withdrawal history.");
    }
  });

  // Admin: list pending/recent withdrawal requests.
  router.get("/admin/withdrawals", authMiddleware, requireAuth, requireAdmin, async (req, res) => {
    try {
      const snap = await db.collection("withdrawalRequests").limit(100).get();
      const withdrawals = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      withdrawals.sort((a, b) => {
        const at = a.createdAt?.toMillis?.() || 0;
        const bt = b.createdAt?.toMillis?.() || 0;
        return bt - at;
      });
      return res.json({ success: true, withdrawals });
    } catch (err) {
      console.error("ADMIN WITHDRAWALS:", err);
      return fail(res, 500, "Unable to load withdrawals.");
    }
  });

  // Admin: approve after manual bank payout is completed.
  router.post("/admin/withdrawals/:id/approve", authMiddleware, requireAuth, requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || "");
      if (!/^[A-Za-z0-9_-]{1,150}$/.test(id)) return fail(res, 400, "Invalid withdrawal ID.");

      const requestRef = db.collection("withdrawalRequests").doc(id);
      const ledgerRef = db.collection("walletLedger").doc(`withdraw_${id}_DEBIT`);

      const approvalResult = await db.runTransaction(async tx => {
        const requestSnap = await tx.get(requestRef);
        const ledgerSnap = await tx.get(ledgerRef);
        if (!requestSnap.exists) throw new Error("NOT_FOUND");

        const request = requestSnap.data();
        if (request.status === "approved") return { alreadyProcessed: true };
        if (request.status !== "pending") throw new Error("NOT_PENDING");
        if (!ledgerSnap.exists) throw new Error("LEDGER_MISSING");

        tx.update(requestRef, {
          status: "approved",
          reviewedBy: req.user.uid,
          reviewedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        });
        tx.update(ledgerRef, {
          status: "approved",
          reviewedBy: req.user.uid,
          reviewedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        });

        return {
          alreadyProcessed: false,
          userId: request.userId,
          amount: request.amount,
          currency: request.currency
        };
      });

      if (!approvalResult.alreadyProcessed) {
        await createUserNotification({
          db,
          FieldValue,
          uid: approvalResult.userId,
          title: "Withdrawal Approved",
          body: `Your ${approvalResult.currency} ${approvalResult.amount} withdrawal has been approved.`,
          type: "withdrawal_approved",
          referenceId: id
        });
      }

      return res.json({
        success: true,
        message: "Withdrawal approved. Confirm the bank payout has been completed before approving."
      });
    } catch (err) {
      console.error("APPROVE WITHDRAWAL:", err);
      if (err.message === "NOT_FOUND") return fail(res, 404, "Withdrawal not found.");
      if (err.message === "NOT_PENDING") return fail(res, 409, "Withdrawal is not pending.");
      if (err.message === "LEDGER_MISSING") return fail(res, 409, "Withdrawal ledger entry is missing.");
      return fail(res, 500, "Unable to approve withdrawal.");
    }
  });

  // Admin: reject and refund exactly once.
  router.post("/admin/withdrawals/:id/reject", authMiddleware, requireAuth, requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || "");
      if (!/^[A-Za-z0-9_-]{1,150}$/.test(id)) return fail(res, 400, "Invalid withdrawal ID.");

      const reason = String(req.body?.reason || "Rejected by administrator").trim().slice(0, 300);
      const requestRef = db.collection("withdrawalRequests").doc(id);
      const refundRef = db.collection("walletLedger").doc(`withdraw_${id}_REFUND`);
      const debitRef = db.collection("walletLedger").doc(`withdraw_${id}_DEBIT`);

      const rejectionResult = await db.runTransaction(async tx => {
        const requestSnap = await tx.get(requestRef);
        if (!requestSnap.exists) throw new Error("NOT_FOUND");

        const request = requestSnap.data();
        const refundSnap = await tx.get(refundRef);
        const debitSnap = await tx.get(debitRef);

        if (request.status === "rejected" && refundSnap.exists) {
          return { alreadyProcessed: true };
        }
        if (request.status !== "pending") throw new Error("NOT_PENDING");
        if (!debitSnap.exists) throw new Error("LEDGER_MISSING");

        const userRef = db.collection("users").doc(request.userId);
        const userSnap = await tx.get(userRef);
        if (!userSnap.exists) throw new Error("USER_NOT_FOUND");

        const user = userSnap.data();
        const currentMinor = balanceMinor(user.balance, request.currency);
        if (currentMinor === null) throw new Error("INVALID_BALANCE");

        tx.update(userRef, {
          balance: major(currentMinor + request.amountMinor, request.currency),
          updatedAt: FieldValue.serverTimestamp()
        });
        tx.update(requestRef, {
          status: "rejected",
          rejectionReason: reason,
          reviewedBy: req.user.uid,
          reviewedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        });
        tx.update(debitRef, {
          status: "rejected",
          reviewedBy: req.user.uid,
          reviewedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        });
        tx.create(refundRef, {
          uid: request.userId,
          type: "withdraw",
          direction: "credit",
          amount: request.amount,
          currency: request.currency,
          status: "refunded",
          referenceId: id,
          description: "Rejected bank withdrawal refund",
          createdAt: FieldValue.serverTimestamp()
        });

        return {
          alreadyProcessed: false,
          userId: request.userId,
          amount: request.amount,
          currency: request.currency,
          rejectionReason: reason
        };
      });

      if (!rejectionResult.alreadyProcessed) {
        await createUserNotification({
          db,
          FieldValue,
          uid: rejectionResult.userId,
          title: "Withdrawal Rejected",
          body: `Your ${rejectionResult.currency} ${rejectionResult.amount} withdrawal was rejected and refunded. Reason: ${rejectionResult.rejectionReason}`,
          type: "withdrawal_rejected",
          referenceId: id
        });
      }

      return res.json({ success: true, message: "Withdrawal rejected and wallet refunded." });
    } catch (err) {
      console.error("REJECT WITHDRAWAL:", err);
      if (err.message === "NOT_FOUND") return fail(res, 404, "Withdrawal not found.");
      if (err.message === "NOT_PENDING") return fail(res, 409, "Withdrawal is not pending.");
      if (err.message === "LEDGER_MISSING") return fail(res, 409, "Withdrawal ledger entry is missing.");
      if (err.message === "USER_NOT_FOUND") return fail(res, 404, "Wallet profile not found.");
      if (err.message === "INVALID_BALANCE") return fail(res, 409, "Wallet balance is invalid.");
      return fail(res, 500, "Unable to reject withdrawal.");
    }
  });

  return router;
}

module.exports = createWithdrawRouter;
