"use strict";

const { getMessaging } = require("firebase-admin/messaging");

const APP_ORIGIN = "https://myzenmoney.app";

async function sendUserPush({
  db,
  uid,
  title,
  body,
  url
}) {
  try {
    const tokenSnapshot = await db
      .collection("users")
      .doc(String(uid))
      .collection("pushTokens")
      .get();

    if (tokenSnapshot.empty) return;

    const tokenDocs = tokenSnapshot.docs.filter(doc => {
      const token = doc.data().token;
      return typeof token === "string" && token.length >= 50;
    });

    const safeUrl = typeof url === "string" &&
      url.startsWith("/") &&
      !url.startsWith("//")
        ? new URL(url, APP_ORIGIN).href
        : APP_ORIGIN + "/";

    const messaging = getMessaging();

    for (let i = 0; i < tokenDocs.length; i += 500) {
      const chunk = tokenDocs.slice(i, i + 500);
      const tokens = chunk.map(doc => doc.data().token);

      const result = await messaging.sendEachForMulticast({
        tokens,
        notification: {
          title: String(title).slice(0, 100),
          body: String(body).slice(0, 500)
        },
        webpush: {
          fcmOptions: {
            link: safeUrl
          }
        }
      });

      const invalidCodes = [
        "messaging/registration-token-not-registered",
        "messaging/invalid-registration-token"
      ];

      const deletePromises = [];

      result.responses.forEach((response, index) => {
        if (
          !response.success &&
          invalidCodes.includes(response.error?.code)
        ) {
          deletePromises.push(chunk[index].ref.delete());
        }
      });

      if (deletePromises.length) {
        await Promise.allSettled(deletePromises);
      }

      console.log(
        "FCM PUSH RESULT:",
        result.successCount,
        "sent,",
        result.failureCount,
        "failed"
      );
    }
  } catch (error) {
    console.error("FCM PUSH ERROR:", error.message);
  }
}

async function createUserNotification({
  db,
  FieldValue,
  uid,
  title,
  body,
  type,
  referenceId = null,
  url = null
}) {
  if (!db || !FieldValue || !uid || !title || !body || !type) {
    console.error("NOTIFICATION: Missing required fields.");
    return false;
  }

  try {
    const notificationRef = db
      .collection("users")
      .doc(String(uid))
      .collection("notifications")
      .doc();

    await notificationRef.set({
      title: String(title),
      body: String(body),
      type: String(type),
      referenceId: referenceId ? String(referenceId) : null,
      url: url ? String(url) : null,
      read: false,
      createdAt: FieldValue.serverTimestamp()
    });

    await sendUserPush({
      db,
      uid,
      title,
      body,
      url
    });

    return true;
  } catch (error) {
    console.error("CREATE USER NOTIFICATION ERROR:", error);
    return false;
  }
}

module.exports = {
  createUserNotification,
  sendUserPush
};
