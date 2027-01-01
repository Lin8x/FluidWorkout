import { signal } from '@preact/signals';
import type { Food, Nutri, Serving, Entry, Meal } from './types';
import { S, scale } from './store';
import { loadBrands, brandByCode } from './brands';

type Row = [string, string, number, number, number, number, number | null, number | null, number | null, number | null];
type Common = [...Row, [string, number][], string];
export const library = signal<Food[]>([]);
export const commons = signal<Food[]>([]);
export const menus = signal<Food[]>([]);
const per = (r: Row | Common): Nutri => ({ kcal: r[2], p: r[3], c: r[4], f: r[5], fib: r[6], sug: r[7], sat: r[8], na: r[9] });
let loading: Promise<void> | undefined;
export const loadFoods = () => (loading ??= (async () => {
  const d: { common: Common[]; all: Row[]; menu?: [string, string, number, number, number, number, number | null, number | null][] } = await (await fetch('foods.json')).json();
  commons.value = d.common.map((r, i) => ({ id: 'c' + i, name: r[0], cat: r[1], per: per(r), servings: r[10].map(([label, g]) => ({ label, g })), src: 'usda', note: r[11] }));
  // Restaurant items come as one whole item, so 'per' holds the item and there is no gram serving.
  menus.value = (d.menu ?? []).map((r, i) => ({ id: 'r' + i, name: r[0], brand: r[1], per: { kcal: r[2], p: r[3], c: r[4], f: r[5], fib: r[6], na: r[7] }, servings: [{ label: 'item', g: 100 }], src: 'menu' }));
  library.value = d.all.map((r, i) => ({ id: 'u' + i, name: r[0], cat: r[1], per: per(r), servings: [], src: 'usda' }));
})());

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim();
const stem = (w: string) => (w.length > 3 ? w.replace(/(ies)$/, 'y').replace(/([^s])s$/, '$1').replace(/oe$/, 'o') : w);
const PLAIN = new Set(['cooked', 'plain', 'raw', 'fresh']);
const cache = new WeakMap<Food, string[]>();
const words = (f: Food) => { let w = cache.get(f); if (!w) cache.set(f, (w = norm(f.name + ' ' + (f.brand ?? '')).split(' ').map(stem))); return w; };
/** Higher is better, 0 is no match. Every query word must match the start of some word. */
export function rank(f: Food, q: string[]): number {
  const w = words(f); let s = 0;
  for (let i = 0; i < q.length; i++) { const k = w.findIndex((x) => x === q[i]); if (k >= 0) s += 10 - Math.min(5, k); else { const j = w.findIndex((x) => x.startsWith(q[i])); if (j < 0 || (q[i].length < 2 && q.length > 1)) return 0; s += 5 - Math.min(3, j); } }
  const len = w.filter((x) => q.includes(x) || !PLAIN.has(x)).length;
  return s * (q.length / Math.max(q.length, len)) ** 0.5 + (f.src === 'mine' ? 6 : 0);
}
export function search(text: string, limit = 40): Food[] {
  const q = norm(text).split(' ').filter((w) => w && !['of', 'the', 'a', 'with', 'some'].includes(w)).map(stem);
  if (!q.length) return [];
  const used = new Map<string, number>(); for (const e of S.value.log) used.set(e.name, (used.get(e.name) ?? 0) + 1);
  const hit: [Food, number][] = [];
  const go = (fs: Food[], boost: number) => { for (const f of fs) { const r = rank(f, q); if (r > 0) hit.push([f, r + boost + Math.min(2, (used.get(f.name) ?? 0) * 0.5)]); } };
  go(S.value.foods, 8); go(commons.value, 7); go(library.value, 0); go(menus.value, 1);
  return hit.sort((a, b) => b[1] - a[1]).slice(0, limit).map((h) => h[0]);
}
export const findFood = (id?: string) => (id ? S.value.foods.find((f) => f.id === id) ?? commons.value.find((f) => f.id === id) ?? library.value.find((f) => f.id === id) ?? menus.value.find((f) => f.id === id) : undefined);

const VOL: Record<string, number> = { cup: 240, tbsp: 15, tsp: 5, 'fl oz': 29.6 };
const liquid = (f: Food) => ['drink', 'soup'].includes(f.cat ?? '') || /milk|juice|oil/i.test(f.name);
/** Serving choices for a food: its own, then weights everyone can use. */
export function servingsOf(f: Food): Serving[] {
  if (f.src === 'menu') return f.servings;
  const s = [...f.servings, { label: 'g', g: 1 }, { label: 'oz', g: 28.35 }];
  if (liquid(f)) for (const k of ['cup', 'fl oz']) if (!s.some((x) => x.label === k)) s.push({ label: k, g: VOL[k] });
  if (f.per.kcal && !s.some((x) => x.label === '100 g')) s.push({ label: '100 g', g: 100 });
  return s;
}
export const entryOf = (f: Food, qty: number, sv: Serving, day: string, meal: Meal, t: number): Omit<Entry, 'id'> => ({ day, meal, t, name: f.name, brand: f.brand, qty, unit: sv.label, g: qty * sv.g, n: scale(f.per, (qty * sv.g) / 100), src: f.src, foodId: f.id });
/** Keep a food we got from elsewhere so it can be edited and found again. */
export const keep = (f: Food) => { if (!findFood(f.id)) S.value = { ...S.value, foods: [f, ...S.value.foods] }; };

/* ---------- online databases ---------- */
const n100 = (o: any, k: string, m = 1) => { const v = Number(o?.[k + '_100g']); return Number.isFinite(v) ? Math.round(v * m * 10) / 10 : null; };
export function fromOFF(p: any): Food | null {
  const x = p?.nutriments; if (!x) return null; const kcal = n100(x, 'energy-kcal') ?? (n100(x, 'energy') != null ? Math.round(n100(x, 'energy')! / 4.184) : null);
  const name = p.product_name || p.generic_name; if (kcal == null || !name) return null;
  const sg = Number(p.serving_quantity);
  return { id: 'off' + p.code, barcode: p.code, name, brand: (p.brands ?? '').split(',')[0] || undefined, src: 'off', per: { kcal: Math.round(kcal), p: n100(x, 'proteins') ?? 0, c: n100(x, 'carbohydrates') ?? 0, f: n100(x, 'fat') ?? 0, fib: n100(x, 'fiber'), sug: n100(x, 'sugars'), sat: n100(x, 'saturated-fat'), na: n100(x, 'sodium', 1000) }, servings: sg > 0 ? [{ label: 'serving', g: sg }] : [] };
}
const FIELDS = 'code,product_name,generic_name,brands,nutriments,serving_quantity';
const getJson = async (u: string, signal?: AbortSignal) => { const r = await fetch(u, { signal }); if (!r.ok) throw new Error(r.status === 429 ? 'The food database is busy. Try again in a minute.' : `The food database answered ${r.status}.`); return r.json(); };
/** Open Food Facts product by barcode. Returns null when the product is not listed. */
export async function byBarcode(code: string): Promise<Food | null> {
  const mine = S.value.foods.find((f) => f.barcode === code); if (mine) return mine; await loadBrands(); const here = brandByCode(code); if (here) return here;
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`);
  if (r.status === 404) return null; if (!r.ok) throw new Error(`The food database answered ${r.status}.`);
  const d = await r.json(); return d.status === 0 ? null : fromOFF({ ...d.product, code });
}
export function fromFDC(x: any): Food | null {
  const g = (id: number) => { const v = x.foodNutrients?.find((n: any) => n.nutrientId === id)?.value; return v == null ? null : Math.round(v * 10) / 10; };
  const kcal = g(1008) ?? g(2047); if (kcal == null) return null;
  const s = x.servingSize && /^(g|grm|ml|mlt)$/i.test(x.servingSizeUnit ?? '') ? [{ label: 'serving', g: x.servingSize }] : [];
  return { id: 'fdc' + x.fdcId, name: String(x.description).toLowerCase().replace(/^./, (c) => c.toUpperCase()), brand: x.brandName || x.brandOwner || undefined, barcode: x.gtinUpc, src: 'usda', per: { kcal: Math.round(kcal), p: g(1003) ?? 0, c: g(1005) ?? 0, f: g(1004) ?? 0, fib: g(1079), sug: g(2000), sat: g(1258), na: g(1093) }, servings: s };
}
export async function searchOnline(q: string, signal?: AbortSignal): Promise<Food[]> {
  const off = getJson(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=20&fields=${FIELDS}`, signal).then((d) => (d.products ?? []).map(fromOFF).filter(Boolean) as Food[]);
  const fdc = getJson(`https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(S.value.fdcKey || 'DEMO_KEY')}&query=${encodeURIComponent(q)}&pageSize=20&dataType=Branded,Foundation,Survey%20(FNDDS)`, signal).then((d) => (d.foods ?? []).map(fromFDC).filter(Boolean) as Food[]);
  const r = await Promise.allSettled([off, fdc]); const ok = r.filter((x): x is PromiseFulfilledResult<Food[]> => x.status === 'fulfilled').map((x) => x.value);
  if (!ok.length) throw (r[0] as PromiseRejectedResult).reason;
  const out: Food[] = []; for (let i = 0; i < 20; i++) for (const a of ok) if (a[i]) out.push(a[i]); return out;
}
