import { registerPlugin } from '@capacitor/core';
import { native, os } from './platform';
import { S, set, logWeight } from './store';
import type { Entry, Night, Session, Walk } from './types';
import { dayOf, addDays, dateOf } from './util';

/** Our own small Android bridge: Health Connect nutrition records with the food's name, and exercise sessions. */
const Fluid = registerPlugin<{ writeNutrition(o: any): Promise<void>; writeExercise(o: any): Promise<void>; request(): Promise<{ granted: boolean }> }>('FluidHealth');
const H = async () => (await import('@capgo/capacitor-health')).Health;
export const hub = os === 'ios' ? 'Apple Health' : 'Health Connect';
const READ = ['steps', 'distance', 'calories', 'weight', 'sleep', 'workouts'] as const;
const WRITE = (os === 'ios' ? ['weight', 'sleep', 'dietaryEnergyConsumed', 'dietaryProtein', 'dietaryWater'] : ['weight', 'sleep', 'dietaryWater']) as any[];

export async function connect(): Promise<string | null> {
  if (!native) return 'Health apps can only be reached from the phone app.';
  const h = await H(), a = await h.isAvailable();
  if (!a.available) return os === 'android' ? 'Health Connect is not set up on this phone. Install or update it from the Play Store, then try again.' : 'Apple Health is not available on this device.';
  const r = await h.requestAuthorization({ read: [...READ], write: WRITE, requestHistoryAccess: true });
  if (os === 'android') await Fluid.request().catch(() => {});
  if (os === 'android' && !r.readAuthorized.length) return 'No permission was given. You can allow it in Health Connect, under App permissions.';
  set((s) => ({ health: { ...s.health, on: true } })); await sync(30); return null;
}
export async function sync(days = 7) {
  if (!native || !S.value.health.on) return;
  const h = await H(), startDate = dateOf(addDays(dayOf(), -days)).toISOString(), endDate = new Date().toISOString();
  const tryIt = async (f: () => Promise<void>) => { try { await f(); } catch (e) { console.warn('health read', e); } };
  await tryIt(async () => {
    const r = await h.queryAggregated({ dataType: 'steps', startDate, endDate, bucket: 'day', aggregation: 'sum' });
    const steps: any = {}; for (const x of r.samples as any[]) steps[dayOf(new Date(x.startDate))] = { n: Math.round(x.value), src: hub };
    set((s) => ({ steps: { ...s.steps, ...steps } }));
  });
  await tryIt(async () => {
    const r = await h.queryAggregated({ dataType: 'calories', startDate, endDate, bucket: 'day', aggregation: 'sum' });
    const burn: any = {}; for (const x of r.samples as any[]) burn[dayOf(new Date(x.startDate))] = Math.round(x.value); set((s) => ({ burn: { ...s.burn, ...burn } }));
  });
  await tryIt(async () => {
    const r = await h.readSamples({ dataType: 'weight', startDate, endDate, limit: 500, ascending: true });
    for (const x of r.samples) { const d = dayOf(new Date(x.startDate)); const have = S.value.weights.find((w) => w.day === d); if (!have || have.src) logWeight(d, x.value, x.sourceName || hub); }
  });
  await tryIt(async () => { const r = await h.readSamples({ dataType: 'sleep', startDate, endDate, limit: 2000, ascending: true }); addNights(nightsFrom(r.samples as any)); });
  set((s) => ({ health: { ...s.health, last: Date.now() } }));
}
type Sample = { startDate: string; endDate: string; sourceName?: string; sleepState?: string; stages?: { stage: string; startDate: string; endDate: string; durationMinutes: number }[] };
/** Join stage fragments into nights. Gaps under two hours belong to the same night, and each app's data stays separate. */
export function nightsFrom(samples: Sample[]): Night[] {
  const seg = samples.flatMap((s) => (s.stages?.length ? s.stages.map((g) => ({ a: +new Date(g.startDate), b: +new Date(g.endDate), k: g.stage, src: s.sourceName ?? 'Health' })) : [{ a: +new Date(s.startDate), b: +new Date(s.endDate), k: s.sleepState ?? 'asleep', src: s.sourceName ?? 'Health' }])).filter((x) => x.b > x.a).sort((x, y) => x.a - y.a);
  const out: Night[] = []; const open = new Map<string, Night & { asleep: number }>();
  const close = (n: Night & { asleep: number }) => { const { asleep, ...r } = n; const light = (r.light ?? 0) + asleep; if ((r.end - r.start) / 6e4 >= 30) out.push({ ...r, light: r.deep || r.rem ? light : undefined, deep: r.deep || undefined, rem: r.rem || undefined, awake: r.awake || undefined }); };
  for (const x of seg) {
    let n = open.get(x.src); if (n && x.a - n.end > 2 * 36e5) { close(n); n = undefined; }
    if (!n) open.set(x.src, (n = { id: 'h' + x.a + x.src, start: x.a, end: x.b, src: x.src, deep: 0, rem: 0, light: 0, awake: 0, asleep: 0 }));
    n.end = Math.max(n.end, x.b); const m = (x.b - x.a) / 6e4; if (x.k === 'deep' || x.k === 'rem' || x.k === 'light' || x.k === 'awake') n[x.k] = (n[x.k] ?? 0) + m; else if (x.k === 'asleep') n.asleep += m;
  }
  open.forEach(close); return out;
}
export const addNights = (ns: Night[]) => set((s) => ({ nights: [...s.nights.filter((o) => !ns.some((n) => n.id === o.id)), ...ns].sort((a, b) => a.start - b.start) }));
/** One night per day: the longest record wins when several apps logged the same sleep. */
export const nightOn = (d: string) => S.value.nights.filter((n) => dayOf(n.end) === d).sort((a, b) => b.end - b.start - (a.end - a.start))[0];
export const asleep = (n: Night) => (n.end - n.start) / 6e4 - (n.awake ?? 0);

const on = () => native && S.value.health.on && S.value.health.write;
export async function writeFood(es: Entry[]) {
  if (!on()) return;
  if (os === 'android') { for (const e of es) await Fluid.writeNutrition({ name: e.name, meal: e.meal, time: e.t, ...e.n }).catch(() => {}); return; }
  const h = await H(); for (const e of es) { const startDate = new Date(e.t).toISOString(); await h.saveSample({ dataType: 'dietaryEnergyConsumed', value: e.n.kcal, startDate, metadata: { HKFoodType: e.name } }); await h.saveSample({ dataType: 'dietaryProtein', value: e.n.p, startDate, metadata: { HKFoodType: e.name } }); }
}
export async function writeWeight(d: string, kg: number) { if (on()) await (await H()).saveSample({ dataType: 'weight', value: kg, startDate: (d === dayOf() ? new Date() : dateOf(d)).toISOString() }); }
export async function writeSleep(n: Night) { if (on()) await (await H()).saveSample({ dataType: 'sleep', value: (n.end - n.start) / 6e4, startDate: new Date(n.start).toISOString(), endDate: new Date(n.end).toISOString() }); }
export async function writeWater(ml: number) { if (on()) await (await H()).saveSample({ dataType: 'dietaryWater', value: ml / 1000, startDate: new Date().toISOString() }); }
export async function writeExercise(x: Session | Walk, name: string) { if (on() && os === 'android' && x.end) await Fluid.writeExercise({ title: name, start: x.start, end: x.end, kind: 'kind' in x ? x.kind : 'strength', kcal: x.kcal ?? 0, metres: 'm' in x ? x.m : 0 }).catch(() => {}); }
export const openSettings = async () => { if (os === 'android') await (await H()).openHealthConnectSettings(); };
