// A plain script on purpose. libheif is LGPL: it stays in its own files next to this one,
// so anyone can swap in their own build without touching the rest of Badda.
importScripts('libheif.js');

const ready = new Promise((resolve) => {
  const lib = self.libheif();
  if (lib.HeifDecoder) resolve(lib);
  else if (typeof lib.then === 'function') lib.then(resolve);
  else lib.onRuntimeInitialized = () => resolve(lib);
});

self.onmessage = async ({ data: { id, bytes } }) => {
  try {
    const lib = await ready;
    const [photo] = new lib.HeifDecoder().decode(bytes);
    if (!photo) throw new Error('no photo inside');
    const width = photo.get_width(), height = photo.get_height();
    const pixels = await new Promise((resolve, reject) => {
      photo.display({ data: new Uint8ClampedArray(width * height * 4), width, height }, (done) => (done ? resolve(done.data) : reject(new Error('the photo is damaged'))));
    });
    photo.free();
    self.postMessage({ id, pixels, width, height }, [pixels.buffer]);
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
