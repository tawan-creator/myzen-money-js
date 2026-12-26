import { app, auth, API_BASE_URL, onAuthStateChanged } from "./firebase.js";

import {
  getMessaging,
  getToken,
  deleteToken,
  isSupported
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging.js";

const VAPID_KEY = "BNnd-XGLF42VEQ6RqR6X4lw1Bj0S7HQ9prZQFW9aJPM_yBE9eS83p_auJm27kQpmgOvW-rb-5SetrSfEjbkOYWM";

const button = document.getElementById("pushToggleBtn");
const statusText = document.getElementById("pushStatus");

const isAndroid = /Android/i.test(navigator.userAgent);

let messaging = null;
let currentUser = null;
let currentToken = null;
let busy = false;

function setStatus(message) {
  if (statusText) statusText.textContent = message;
}

function setButton(label, disabled = false) {
  if (!button) return;
  button.textContent = label;
  button.disabled = disabled;
}

async function registerToken(token, user) {
  const idToken = await user.getIdToken();

  const response = await fetch(`${API_BASE_URL}/api/push/register`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ token })
  });

  if (!response.ok) {
    throw new Error("Unable to register notification token.");
  }
}

async function unregisterToken(token, user) {
  const idToken = await user.getIdToken();

  const response = await fetch(`${API_BASE_URL}/api/push/unregister`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ token })
  });

  if (!response.ok) {
    throw new Error("Unable to unregister notification token.");
  }
}

async function getDeviceToken() {
  const registration = await navigator.serviceWorker.register(
    "/firebase-messaging-sw.js"
  );

  return await getToken(messaging, {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: registration
  });
}

async function enablePush() {
  if (busy || !currentUser) return;

  busy = true;
  setButton("Enabling...", true);

  try {
    if (!isAndroid) {
      throw new Error("Android Chrome is required.");
    }

    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      throw new Error("This browser does not support web notifications.");
    }

    if (Notification.permission === "denied") {
      throw new Error("Notifications are blocked. Enable them in Chrome site settings.");
    }

    const permission = await Notification.requestPermission();

    if (permission !== "granted") {
      throw new Error("Notification permission was not granted.");
    }

    const token = await getDeviceToken();

    if (!token) {
      throw new Error("Could not get notification token.");
    }

    await registerToken(token, currentUser);

    currentToken = token;
    setStatus("Notifications are enabled on this Android device.");
    setButton("Disable Notifications");

  } catch (error) {
    console.error("PUSH ENABLE ERROR:", error);
    setStatus(error.message || "Unable to enable notifications.");
    setButton("Enable Notifications");

  } finally {
    busy = false;
  }
}

async function disablePush() {
  if (busy || !currentUser) return;

  busy = true;
  setButton("Disabling...", true);

  try {
    const token = currentToken || await getDeviceToken();

    if (token) {
      await unregisterToken(token, currentUser);
      await deleteToken(messaging);
    }

    currentToken = null;
    setStatus("Notifications are disabled on this device.");
    setButton("Enable Notifications");

  } catch (error) {
    console.error("PUSH DISABLE ERROR:", error);
    setStatus(error.message || "Unable to disable notifications.");
    setButton("Disable Notifications");

  } finally {
    busy = false;
  }
}

if (!isAndroid) {
  setStatus("Push notifications are available on Android devices only.");
  setButton("Android Only", true);

} else if (!button || !statusText) {
  console.warn("PUSH UI ELEMENTS NOT FOUND.");

} else {
  button.addEventListener("click", async () => {
    if (currentToken) {
      await disablePush();
    } else {
      await enablePush();
    }
  });

  isSupported()
    .then(supported => {
      if (!supported) {
        setStatus("Firebase Messaging is not supported in this browser.");
        setButton("Not Supported", true);
        return;
      }

      messaging = getMessaging(app);

      onAuthStateChanged(auth, async user => {
        currentUser = user;
        currentToken = null;

        if (!user) {
          setStatus("Please sign in to enable notifications.");
          setButton("Sign In Required", true);
          return;
        }

        if (Notification.permission === "granted") {
          try {
            const token = await getDeviceToken();

            if (token) {
              await registerToken(token, user);
              currentToken = token;
              setStatus("Notifications are enabled on this Android device.");
              setButton("Disable Notifications");
              return;
            }
          } catch (error) {
            console.warn("PUSH TOKEN RESTORE:", error);
          }
        }

        setStatus("Enable notifications to receive MYZEN MONEY updates.");
        setButton("Enable Notifications");
      });
    })
    .catch(error => {
      console.error("PUSH SUPPORT ERROR:", error);
      setStatus("Unable to initialize notifications.");
      setButton("Unavailable", true);
    });
}
