import type { Food } from './types';
import { uid } from './util';
/** Reads printed text on the device with Tesseract. Nothing is uploaded. */
export async function readPicture(photo: Blob): Promise<string> {
  const { createWorker, PSM } = await import('tesseract.js'), at = new URL('./ai/ocr/', document.baseURI).href;
  const b = await createImageBitmap(photo), k = Math.min(2.5, Math.max(1, 1800 / Math.max(b.width, b.height))), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const x = c.getContext('2d')!; x.filter = 'grayscale(1) contrast(1.25)'; x.drawImage(b, 0, 0, c.width, c.height);
  const w = await createWorker('eng', 1, { workerPath: at + 'worker.min.js', corePath: at + 'tesseract-core-simd-lstm.wasm.js', langPath: at.slice(0, -1), gzip: false, workerBlobURL: false, cacheMethod: 'none' });
  try { await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: '1' }); return (await w.recognize(c)).data.text; } finally { await w.terminate(); }
}
/** Pulls one serving out of the text of a US style nutrition panel. */
export function parseLabel(text: string): Food | null {
  // Printed "0g" is often read as "Og", and a g after a number as 9 or q.
  const t = text.replace(/\b[Oo](?=\s?m?g\b)/g, '0').replace(/(\d)\s?q\b/g, '$1g').replace(/[|]/g, ' '), one = (re: RegExp) => { const m = t.match(re); return m ? parseFloat(m[1].replace(',', '.')) : null; };
  const kcal = one(/calories(?!\s*from)[^\d]{0,24}(\d{1,4})\b/i) ?? one(/energy[^\n]*?(\d{1,4})\s?kcal/i), serv = one(/serving\s*size[^\n]*?\(?\s?(\d+(?:[.,]\d+)?)\s?(?:g|ml)\b/i) ?? one(/serving\s*size[^\n]*\((\d{1,3})[90]\)/i) ?? one(/serving\s*size[^\n]*\n[^\n]*?\(?(\d+(?:[.,]\d+)?)\s?(?:g|ml)\b/i);
  // With no unit left, a last digit of 9 or 0 that makes the number impossible was the letter g.
  const gram = (n: string, u = 'g') => { const v = one(new RegExp(`${n}[^\\d\\n]{0,14}(\\d+(?:[.,]\\d+)?)\\s?${u}\\b`, 'i')); if (v != null) return v; const w = one(new RegExp(`${n}[^\\d\\n]{0,14}(\\d+(?:[.,]\\d+)?)`, 'i')); return w != null && u === 'g' && kcal != null && w >= 10 && (w % 10 === 9 || w % 10 === 0) && w * 4 > kcal * 1.5 ? Math.floor(w / 10) : w; };
  const p = gram('protein'), c = gram('carb\\w*\\.?'), f = gram('(?:total\\s*)fat') ?? gram('fat'); if (kcal == null || [p, c, f].filter((v) => v != null).length < 2) return null;
  const g = serv && serv > 0 && serv < 1500 ? serv : 100, k = 100 / g, m = (v: number | null) => (v == null ? null : Math.round(v * k * 10) / 10);
  return { id: uid(), name: '', src: 'mine', servings: [{ label: 'serving', g }], per: { kcal: Math.round(kcal * k), p: m(p) ?? 0, c: m(c) ?? 0, f: m(f) ?? 0, fib: m(gram('(?:fiber|fibre)')), sug: m(gram('(?:total\\s*)?sugars?')), sat: m(gram('(?:saturated(?:\\s*fat)?|sat\\.?\\s*fat)')), na: m(gram('sodium', 'mg')) } };
}
