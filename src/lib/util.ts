export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const p2 = (n: number) => String(n).padStart(2, '0');
/** Local calendar day, YYYY-MM-DD. Never UTC. */
export const dayOf = (t: number | Date = new Date()) => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
export const dateOf = (day: string) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (day: string, n: number) => { const d = dateOf(day); d.setDate(d.getDate() + n); return dayOf(d); };
export const daysBetween = (a: string, b: string) => Math.round((dateOf(b).getTime() - dateOf(a).getTime()) / 864e5);
export const weekOf = (day: string) => { const d = dateOf(day); const s = addDays(day, -((d.getDay() + 6) % 7)); return Array.from({ length: 7 }, (_, i) => addDays(s, i)); };
export const fmtDay = (day: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }) => dateOf(day).toLocaleDateString(undefined, o);
export const fmtTime = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
export const num = (n: number, d = 0) => (Number.isFinite(n) ? n : 0).toLocaleString(undefined, { maximumFractionDigits: d });
export const dur = (min: number) => { const m = Math.round(min); return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60 ? (m % 60) + 'm' : ''}`.trim(); };
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const avg = (a: number[]) => (a.length ? sum(a) / a.length : 0);
export const LB = 2.2046226218;
type U = 'us' | 'metric';
export const wt = (kg: number, u: U, d = 1) => num(u === 'us' ? kg * LB : kg, d);
/** Lifting loads: snap to the nearest quarter so 12.5 lb survives the trip through kg. */
export const load = (kg: number, u: U) => { const v = u === 'us' ? kg * LB : kg; return Math.round(v * 4) / 4; };
export const toKg = (v: number, u: U) => (u === 'us' ? v / LB : v);
export const wu = (u: U) => (u === 'us' ? 'lb' : 'kg');
export const dist = (m: number, u: U) => (u === 'us' ? `${num(m / 1609.344, 2)} mi` : `${num(m / 1000, 2)} km`);
export const ftin = (cm: number) => { const i = Math.round(cm / 2.54); return `${Math.floor(i / 12)}'${i % 12}"`; };
export const safeUrl = (u: string) => { try { const x = new URL(/^https?:/i.test(u) ? u : 'https://' + u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
