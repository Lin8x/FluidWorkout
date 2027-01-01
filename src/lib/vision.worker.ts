/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web/wasm';
const N = 224, D = 768; let ses: Promise<ort.InferenceSession> | undefined, lab: Promise<Float32Array> | undefined;
const bytes = async (u: string) => { const r = await fetch(u); if (!r.ok) throw new Error('The photo AI is missing from this build.'); return r.arrayBuffer(); };
const load = (base: string) => { ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1; ses ??= bytes(base + 'ai/food-vision.onnx').then((b) => ort.InferenceSession.create(b, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' })); lab ??= bytes(base + 'ai/labels.bin').then((b) => new Float32Array(b)); ses.catch(() => (ses = undefined)); lab.catch(() => (lab = undefined)); return Promise.all([ses, lab]); };
/** How alike the picture (or one part of it) is to every label, -1 to 1. */
self.onmessage = async (e: MessageEvent<{ id: number; base: string; bmp?: ImageBitmap; crops?: [number, number, number, number][] }>) => {
  const { id, base, bmp, crops } = e.data;
  try {
    const [s, L] = await load(base); if (!bmp || !crops) { postMessage({ id, done: true }); return; }
    const c = new OffscreenCanvas(N, N), x = c.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingQuality = 'high';
    for (const [k, [a, b, w, h]] of crops.entries()) {
      x.drawImage(bmp, a * bmp.width, b * bmp.height, w * bmp.width, h * bmp.height, 0, 0, N, N); const d = x.getImageData(0, 0, N, N).data, t = new Float32Array(3 * N * N);
      for (let i = 0; i < N * N; i++) for (let q = 0; q < 3; q++) t[q * N * N + i] = d[i * 4 + q] / 127.5 - 1;
      const r = await s.run({ pixel_values: new ort.Tensor('float32', t, [1, 3, N, N]) }, ['pooler_output']), v = r.pooler_output.data as Float32Array; let m = 0; for (const y of v) m += y * y; m = Math.sqrt(m);
      const sim = new Float32Array(L.length / D); for (let i = 0; i < sim.length; i++) { let z = 0; for (let j = 0; j < D; j++) z += L[i * D + j] * v[j]; sim[i] = z / m; }
      postMessage({ id, k, sim, done: k === crops.length - 1 });
    }
    bmp.close();
  } catch (err: any) { postMessage({ id, error: String(err?.message ?? err) }); }
};
