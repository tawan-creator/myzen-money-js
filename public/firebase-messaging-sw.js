self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const target = event.notification.data?.url || "/";
  const safeUrl = new URL(target, self.location.origin);

  if (safeUrl.origin !== self.location.origin) {
    return;
  }

  event.waitUntil(
    clients.openWindow(safeUrl.href)
  );
});

importScripts("https://www.gstatic.com/firebasejs/11.10.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyBhy1tSWb_W-xI11w9l7DD5zPPVjKUttsE",
  authDomain: "myzen-money.firebaseapp.com",
  projectId: "myzen-money",
  storageBucket: "myzen-money.firebasestorage.app",
  messagingSenderId: "1038004956760",
  appId: "1:1038004956760:web:2d8a3503609f22373f242d"
});

const messaging = firebase.messaging();
