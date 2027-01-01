import LABELS from '../data/food-labels.json';
import { library, loadFoods } from './foods';
import type { Food } from './types';
/** Names the food in a photo on the device itself. SigLIP 2 compares the picture with a list of dishes; nothing is uploaded. */
type Label = [name: string, food: number, lo: number, mid: number, hi: number];
const L = LABELS as Label[], SCALE = 112, FLOOR = 0.1;
export interface Seen { name: string; p: number; g: [number, number, number]; food: Food }
let w: Worker | undefined, n = 0; const jobs = new Map<number, (m: any) => void>();
const worker = () => { if (!w) { w = new Worker(new URL('./vision.worker.ts', import.meta.url), { type: 'module' }); w.onmessage = (e) => jobs.get(e.data.id)?.(e.data); w.onerror = () => { for (const f of jobs.values()) f({ error: 'The photo AI could not start on this device.' }); w = undefined; }; } return w; };
const base = () => new URL('./', document.baseURI).href;
/** Load the model ahead of time so the first photo is quick. */
export const warm = () => { const id = ++n; jobs.set(id, () => jobs.delete(id)); worker().postMessage({ id, base: base() }); };
export function rankLabels(sims: Float32Array[]): { i: number; p: number }[] | null {
  const full = sims[0]; let top = 0; for (let i = 1; i < full.length; i++) if (full[i] > full[top]) top = i;
  let best = -1; for (let i = 0; i < L.length; i++) best = Math.max(best, full[i]); if (best < FLOOR || top >= L.length) return null;
  const out = new Float32Array(L.length);
  // The whole picture counts fully. Close-ups of each corner only add sides the whole picture hides.
  sims.forEach((s, k) => { let sum = 0, mx = -1; for (const v of s) mx = Math.max(mx, v); if (k && mx < FLOOR) return; for (const v of s) sum += Math.exp(SCALE * (v - mx)); for (let i = 0; i < L.length; i++) out[i] = Math.max(out[i], (Math.exp(SCALE * (s[i] - mx)) / sum) * (k ? 0.5 : 1)); });
  return [...out].map((p, i) => ({ i, p })).sort((a, b) => b.p - a.p).slice(0, 10);
}
const CROPS: [number, number, number, number][] = [[0, 0, 1, 1], [0, 0, 0.55, 0.55], [0.45, 0, 0.55, 0.55], [0, 0.45, 0.55, 0.55], [0.45, 0.45, 0.55, 0.55]];
/** Reports the first answer as soon as the whole picture is read, then again as each corner is checked. Null means no food. */
export async function look(photo: Blob, report: (s: Seen[] | null, done: boolean) => void): Promise<void> {
  await loadFoods(); const bmp = await createImageBitmap(photo), id = ++n, sims: Float32Array[] = [];
  await new Promise<void>((ok, no) => {
    const stop = (e?: Error) => { jobs.delete(id); clearTimeout(t); e ? no(e) : ok(); }, t = setTimeout(() => stop(new Error('This phone took too long to read the photo.')), 90_000);
    jobs.set(id, (m) => { if (m.error) return stop(new Error(m.error)); sims.push(m.sim); const r = rankLabels(sims); report(r && r.map(({ i, p }) => ({ name: L[i][0][0].toUpperCase() + L[i][0].slice(1), p, g: [L[i][2], L[i][3], L[i][4]], food: library.value[L[i][1]] })), m.done); if (m.done) stop(); });
    worker().postMessage({ id, base: base(), bmp, crops: CROPS }, [bmp]);
  });
}
