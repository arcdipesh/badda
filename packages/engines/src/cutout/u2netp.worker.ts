import { InferenceSession, Tensor } from 'onnxruntime-web/wasm';

const SIDE = 320;
const MEAN = [0.485, 0.456, 0.406], SPREAD = [0.229, 0.224, 0.225];
let session: Promise<InferenceSession> | undefined;

type Job = { id: number; image: ImageData; base: string };

function open(base: string) {
  return InferenceSession.create(`${base}u2netp.onnx`, { executionProviders: ['wasm'] });
}

/** Average of the pixels under each of the 320 × 320 cells, in the order the model expects. */
function shrink({ data, width, height }: ImageData): Float32Array {
  const out = new Float32Array(3 * SIDE * SIDE);
  let brightest = 1;
  for (let y = 0; y < SIDE; y++) {
    const y0 = Math.floor((y * height) / SIDE), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * height) / SIDE));
    for (let x = 0; x < SIDE; x++) {
      const x0 = Math.floor((x * width) / SIDE), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * width) / SIDE));
      const sum = [0, 0, 0];
      for (let sy = y0; sy < y1; sy++) {
        for (let sx = x0; sx < x1; sx++) for (let c = 0; c < 3; c++) sum[c]! += data[(sy * width + sx) * 4 + c]!;
      }
      for (let c = 0; c < 3; c++) {
        const value = sum[c]! / ((y1 - y0) * (x1 - x0));
        out[c * SIDE * SIDE + y * SIDE + x] = value;
        if (value > brightest) brightest = value;
      }
    }
  }
  for (let i = 0; i < out.length; i++) {
    const c = Math.floor(i / (SIDE * SIDE));
    out[i] = (out[i]! / brightest - MEAN[c]!) / SPREAD[c]!;
  }
  return out;
}

// ONNX Runtime starts its helper threads from this same file. They must not take our jobs.
if (!self.name.startsWith('em-pthread')) self.onmessage = async ({ data: { id, image, base } }: MessageEvent<Job>) => {
  try {
    session ??= open(base);
    const model = await session.catch((error) => {
      session = undefined;
      throw error;
    });
    const input = new Tensor('float32', shrink(image), [1, 3, SIDE, SIDE]);
    const output = (await model.run({ [model.inputNames[0]!]: input }))[model.outputNames[0]!]!.data as Float32Array;
    const mask = new Float32Array(SIDE * SIDE);
    for (let i = 0; i < mask.length; i++) mask[i] = Math.min(1, Math.max(0, output[i]!));
    self.postMessage({ id, mask, side: SIDE }, { transfer: [mask.buffer] });
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
