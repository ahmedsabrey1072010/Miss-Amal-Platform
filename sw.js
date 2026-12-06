// sw.js - Service Worker for Global Code and AI Academy push notifications
self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (_) {
      data = { body: event.data.text() };
    }
  }

  const title = data.title || 'إشعار جديد • Global Code and AI Academy';
  const iconUrl = data.icon || 'أيقونة منصة الترجمة والذكاء الاصطناعي – 16 Nov 2026, 6.25 pm_20261116_182526_٠٠٠٠.png';
  const options = {
    body: data.body || 'يوجد تحديث أو إشعار تعليمي جديد على المنصة.',
    icon: iconUrl,
    badge: iconUrl,
    data: { url: data.url || '/' }
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
    })
  );
});
