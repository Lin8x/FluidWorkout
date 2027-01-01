import type { Food, Lab } from './types';
import { S } from './store';
import { cap, preview } from './platform';

/** Where AI answers come from: Claude through the page in the browser preview, or the person's own API key in the app. */
export const aiReady = async (): Promise<'page' | 'key' | null> => (preview ? ((await cap('sample')) ? 'page' : null) : S.value.ai.key ? 'key' : null);
export const MODELS: [string, string][] = [['claude-opus-5-6', 'Opus 5.6, most accurate'], ['claude-sonnet-5-6', 'Sonnet 5.6, half the price'], ['claude-haiku-5-5', 'Haiku 5.5, cheapest']];

export async function shrink(file: Blob, max = 1280): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as any); const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Could not read that image.'))), 'image/jpeg', 0.85));
}
const b64 = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok((r.result as string).split(',')[1]); r.onerror = no; r.readAsDataURL(b); });

async function ask(prompt: string, schema: Record<string, unknown>, files: Blob[] = [], web = false): Promise<any> {
  if (preview) {
    const sample = await cap('sample'); if (!sample) throw new Error('Claude is not available in this view.');
    const lim = await sample.limits().catch(() => ({})); if (files.length && !lim.images) throw new Error('Photos are not available in this view. Search for the food instead.');
    if (files.some((f) => !f.type.startsWith('image/'))) throw new Error('The browser preview reads photos only. Take a picture of the page instead.');
    try { return await sample.json(`${prompt}\n\nAnswer with JSON only, matching this JSON Schema:\n${JSON.stringify(schema)}`, { ...(files.length ? { images: files } : {}), ...(web && lim.webSearch ? { webSearch: true } : {}) }); }
    catch (e: any) { throw new Error(e?.code === 'rate_limited' ? 'Too many requests. Try again in a few minutes.' : e?.code === 'not_granted' ? 'Claude was not allowed for this page.' : 'Claude could not answer that. Try again.'); }
  }
  const { key, model } = S.value.ai; if (!key) throw new Error('Add a Claude API key in Settings to use this.');
  const [{ default: Anthropic }, { jsonSchemaOutputFormat }] = await Promise.all([import('@anthropic-ai/sdk'), import('@anthropic-ai/sdk/helpers/json-schema')]);
  // The key belongs to the person using the app and never leaves their phone except to call the API.
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, timeout: 90_000 });
  const media = await Promise.all(files.map(async (f) => f.type === 'application/pdf'
    ? { type: 'document' as const, source: { type: 'base64' as const, media_type: 'application/pdf' as const, data: await b64(f) } }
    : { type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data: await b64(f) } }));
  try {
    const r = await client.messages.parse({ model, max_tokens: 16000, output_config: { effort: 'low', format: jsonSchemaOutputFormat(schema as any) }, messages: [{ role: 'user', content: [...media, { type: 'text', text: prompt }] }] });
    if (r.stop_reason !== 'end_turn' || !r.parsed_output) throw new Error('Claude could not answer that. Try another photo.');
    return r.parsed_output;
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new Error('That API key was not accepted. Check it in Settings.');
    if (e instanceof Anthropic.RateLimitError) throw new Error('Your API account is at its limit. Try again shortly.');
    if (e instanceof Anthropic.APIConnectionError) throw new Error('No connection. Your photo was not sent.');
    throw e;
  }
}
const obj = (p: Record<string, unknown>) => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false });
const N = { type: 'number' }, T = { type: 'string' };
export interface Scan { title: string; items: { name: string; portion: string; grams_low: number; grams_likely: number; grams_high: number; kcal_per_100g: number; protein_per_100g: number; carbs_per_100g: number; fat_per_100g: number; fiber_per_100g: number }[]; unsure_about: string }
const SCAN = obj({ title: T, items: { type: 'array', items: obj({ name: T, portion: T, grams_low: N, grams_likely: N, grams_high: N, kcal_per_100g: N, protein_per_100g: N, carbs_per_100g: N, fat_per_100g: N, fiber_per_100g: N }) }, unsure_about: T });
export const scanMeal = async (photo: Blob | null, hint: string): Promise<Scan> => {
  const r: Scan = await ask(`Estimate the nutrition of ${photo ? 'the meal in this photo' : 'this meal'}.${hint ? ` The person describes it as: "${hint}".` : ''}
List each distinct food, including cooking oil, dressings and sauces that are likely present. For each give the edible weight in grams as a realistic low, likely and high value: low and high should bracket what the portion could plausibly be, so make the range wide when size or hidden ingredients are hard to judge. Give nutrition per 100 g as eaten. "portion" is a short everyday description such as "1 cup". "title" is a short name for the whole meal. "unsure_about" is one short sentence naming what would change the estimate most, or an empty string. If there is no food, return an empty items list.`, SCAN, photo ? [photo] : []);
  const ok = (x: any) => Number.isFinite(x) && x >= 0;
  r.items = (r.items ?? []).filter((i) => ok(i.grams_likely) && ok(i.kcal_per_100g)).map((i) => ({ ...i, grams_low: Math.min(i.grams_low || i.grams_likely * 0.7, i.grams_likely), grams_high: Math.max(i.grams_high || i.grams_likely * 1.4, i.grams_likely) }));
  return r;
};
const LABEL = obj({ name: T, brand: T, serving_grams: N, kcal: N, protein: N, carbs: N, fat: N, fiber: N, sugar: N, saturated_fat: N, sodium_mg: N });
export const scanLabel = async (photo: Blob): Promise<Food | null> => {
  const r = await ask('Read this nutrition facts label. Report the values printed for one serving, and the serving size in grams (or ml). Use 0 for anything not printed, and a short product name if visible.', LABEL, [photo]);
  if (!(r.serving_grams > 0) || !Number.isFinite(r.kcal)) return null; const k = 100 / r.serving_grams, m = (v: number) => Math.round((Number(v) || 0) * k * 10) / 10;
  return { id: 'ai' + Date.now().toString(36), name: String(r.name || 'Scanned food'), brand: r.brand ? String(r.brand) : undefined, src: 'ai', servings: [{ label: 'serving', g: r.serving_grams }], per: { kcal: Math.round(r.kcal * k), p: m(r.protein), c: m(r.carbs), f: m(r.fat), fib: m(r.fiber), sug: m(r.sugar), sat: m(r.saturated_fat), na: Math.round(r.sodium_mg * k) || 0 } };
};
const WEB = obj({ foods: { type: 'array', items: obj({ name: T, brand: T, serving_label: T, serving_grams: N, kcal: N, protein: N, carbs: N, fat: N, fiber: N, source_url: T }) } });
/** Browser preview only: outside food databases are blocked there, so Claude looks the food up. */
export const lookupFood = async (q: string): Promise<Food[]> => {
  const r = await ask(`Find published nutrition facts for this food or packaged product: "${q}". It may be a barcode number. Give up to 4 matches with values for one serving and the page each came from. Return an empty list if you cannot find a real source.`, WEB, [], true);
  return (r.foods ?? []).filter((x: any) => x.serving_grams > 0 && Number.isFinite(x.kcal)).map((x: any, i: number): Food => { const k = 100 / x.serving_grams, m = (v: number) => Math.round((Number(v) || 0) * k * 10) / 10; return { id: 'web' + Date.now().toString(36) + i, name: String(x.name), brand: x.brand ? String(x.brand) : undefined, src: 'web', note: String(x.source_url ?? ''), servings: [{ label: String(x.serving_label || 'serving'), g: x.serving_grams }], per: { kcal: Math.round(x.kcal * k), p: m(x.protein), c: m(x.carbs), f: m(x.fat), fib: m(x.fiber) } }; });
};
const LABS = obj({ date: T, results: { type: 'array', items: obj({ name: T, value: N, unit: T, ref_low: { type: ['number', 'null'] }, ref_high: { type: ['number', 'null'] } }) } });
export const readLab = async (file: Blob): Promise<{ date: string; results: { name: string; value: number; unit: string; ref_low: number | null; ref_high: number | null }[] }> =>
  ask('Transcribe the numeric results from this lab report exactly as printed: test name, value, unit, and the reference range printed next to it (null where none is printed). "date" is the collection date as YYYY-MM-DD, or an empty string. Do not interpret the results, and leave out names and ID numbers.', LABS, [file]);
export type { Lab };
