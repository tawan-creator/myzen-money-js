"use strict";

const express = require("express");
const { sendUserPush } = require("./notification-helper");

module.exports = function createNotificationRoutes({
  db,
  FieldValue,
  authMiddleware,
  requireAdmin
}) {
  const router = express.Router();

  function notificationsRef(uid) {
    return db.collection("users")
      .doc(uid)
      .collection("notifications");
  }

  // GET MY NOTIFICATIONS
  router.get(
    "/notifications",
    authMiddleware,
    async (req, res) => {
      try {
        const uid = req.user.uid;
        const limit = Math.min(
          Math.max(Number(req.query.limit) || 30, 1),
          100
        );

        const snapshot = await notificationsRef(uid)
          .orderBy("createdAt", "desc")
          .limit(limit)
          .get();

        const notifications = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));

        return res.json({
          success: true,
          notifications
        });
      } catch (error) {
        console.error("GET NOTIFICATIONS ERROR:", error);
        return res.status(500).json({
          success: false,
          message: "Unable to load notifications."
        });
      }
    }
  );

  // GET UNREAD COUNT
  router.get(
    "/notifications/unread-count",
    authMiddleware,
    async (req, res) => {
      try {
        const snapshot = await notificationsRef(req.user.uid)
          .where("read", "==", false)
          .count()
          .get();

        return res.json({
          success: true,
          unreadCount: snapshot.data().count
        });
      } catch (error) {
        console.error("UNREAD COUNT ERROR:", error);
        return res.status(500).json({
          success: false,
          message: "Unable to load unread count."
        });
      }
    }
  );

  // MARK ONE AS READ
  router.patch(
    "/notifications/:id/read",
    authMiddleware,
    async (req, res) => {
      try {
        const id = String(req.params.id || "");

        if (!/^[A-Za-z0-9_-]{1,150}$/.test(id)) {
          return res.status(400).json({
            success: false,
            message: "Invalid notification ID."
          });
        }

        const ref = notificationsRef(req.user.uid).doc(id);
        const snapshot = await ref.get();

        if (!snapshot.exists) {
          return res.status(404).json({
            success: false,
            message: "Notification not found."
          });
        }

        await ref.update({
          read: true,
          readAt: FieldValue.serverTimestamp()
        });

        return res.json({ success: true });
      } catch (error) {
        console.error("MARK NOTIFICATION READ ERROR:", error);
        return res.status(500).json({
          success: false,
          message: "Unable to update notification."
        });
      }
    }
  );

  // MARK ALL AS READ
  router.post(
    "/notifications/read-all",
    authMiddleware,
    async (req, res) => {
      try {
        const snapshot = await notificationsRef(req.user.uid)
          .where("read", "==", false)
          .limit(400)
          .get();

        if (!snapshot.empty) {
          const batch = db.batch();

          snapshot.docs.forEach(doc => {
            batch.update(doc.ref, {
              read: true,
              readAt: FieldValue.serverTimestamp()
            });
          });

          await batch.commit();
        }

        return res.json({
          success: true,
          updated: snapshot.size
        });
      } catch (error) {
        console.error("MARK ALL READ ERROR:", error);
        return res.status(500).json({
          success: false,
          message: "Unable to update notifications."
        });
      }
    }
  );


// ADMIN - BROADCAST ANNOUNCEMENT
router.post(
  "/admin/announcements",
  authMiddleware,
  requireAdmin,
  async (req, res) => {
    try {
      const title = String(req.body?.title || "").trim();
      const body = String(req.body?.body || "").trim();

      if (!title || !body) {
        return res.status(400).json({
          success: false,
          message: "Title and message are required."
        });
      }

      if (title.length > 100 || body.length > 1000) {
        return res.status(400).json({
          success: false,
          message: "Title or message is too long."
        });
      }

      const usersSnapshot = await db.collection("users").get();

      if (usersSnapshot.empty) {
        return res.json({
          success: true,
          sentCount: 0
        });
      }

      let sentCount = 0;

      for (let i = 0; i < usersSnapshot.docs.length; i += 450) {
        const batch = db.batch();
        const userDocs = usersSnapshot.docs.slice(i, i + 450);

        userDocs.forEach(userDoc => {
          const notificationRef = notificationsRef(userDoc.id).doc();

          batch.set(notificationRef, {
            title,
            body,
            type: "admin_announcement",
            referenceId: null,
            url: null,
            read: false,
            createdAt: FieldValue.serverTimestamp()
          });
        });

        await batch.commit();
        sentCount += userDocs.length;

        await Promise.all(
          userDocs.map(userDoc =>
            sendUserPush({
              db,
              uid: userDoc.id,
              title,
              body,
              url: "/"
            })
          )
        );
      }

      return res.json({
        success: true,
        sentCount
      });
    } catch (error) {
      console.error("ADMIN ANNOUNCEMENT ERROR:", error);
      return res.status(500).json({
        success: false,
        message: "Unable to send announcement."
      });
    }
  }
);

  return router;
};
