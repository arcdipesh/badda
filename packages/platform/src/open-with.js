// Part of the offline worker. When another app shares files to Badda, the browser sends them here as a form.
// They are put on a shelf on this device and the app picks them up. Nothing goes to a server.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'POST' || new URL(request.url).pathname !== '/open') return;
  event.respondWith((async () => {
    const files = (await request.formData()).getAll('files').filter((f) => typeof f !== 'string');
    await caches.delete('opened-files');
    const shelf = await caches.open('opened-files');
    await Promise.all(files.slice(0, 30).map((file, i) => shelf.put(`/opened/${String(i).padStart(2, '0')}`, new Response(file, {
      headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-Name': encodeURIComponent(file.name) },
    }))));
    return Response.redirect('/#/open', 303);
  })());
});
