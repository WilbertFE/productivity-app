// Only task reminders: shows a pushed notification and opens the app when it is
// tapped. It caches nothing.

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data.json();
  } catch {
    // an empty push still has to show something
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Reminder", {
      body: data.body,
      tag: data.tag,
      icon: "/icon-192.png",
      data: { url: data.url || "/today" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/today", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      const open = windows.find((w) => w.url === url);
      return open ? open.focus() : self.clients.openWindow(url);
    }),
  );
});
