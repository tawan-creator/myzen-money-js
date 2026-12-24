"use strict";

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

    return true;
  } catch (error) {
    console.error("CREATE USER NOTIFICATION ERROR:", error);
    return false;
  }
}

module.exports = {
  createUserNotification
};
