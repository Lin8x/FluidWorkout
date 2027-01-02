import { signal, useSignal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren, ComponentType, JSX } from 'preact';
import { S, blobUrl, getBlob } from '../lib/store';
import { stripFor, remoteFrames, exById } from '../lib/exercises';
import { BodyMap } from './Figure';
import { Buddy } from './Buddy';
import { still, react, type Act } from './motion';
import { clamp } from '../lib/util';

const I: Record<string, string> = {
  home: 'M4 11 12 4l8 7v8a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19z', food: 'M12 8c-2-2.500-8-2-8 4 0 5 3.500 9 6 9 1 0 1.300-.5 2-.5s1 .5 2 .5c2.500 0 6-4 6-9 0-6-6-6.500-8-4zm0 0c0-2 1-4 3.500-5', lift: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12', you: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c.5-4 3.500-6 7.500-6s7 2 7.500 6', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6 6 18', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', check: 'M5 12.500 10 17.500 19.500 7', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.500 16.500 21 21', cam: 'M4 8h3.500L9 5.500h6L16.500 8H20a1 1 0 0 1 1 1v9.500a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 17a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z', code: 'M4 6v12M7.500 6v12M11 6v12M14 6v12M17 6v12M20 6v12', bolt: 'M13 3 5 13.500h6L10 21l9-11h-6.500z', scale: 'M5 4h14a1.500 1.500 0 0 1 1.500 1.500v13A1.500 1.500 0 0 1 19 20H5a1.500 1.500 0 0 1-1.500-1.500v-13A1.500 1.500 0 0 1 5 4zM8 11a4 4 0 0 1 8 0zM12 11l1.500-2.500', drop: 'M12 3.500c3.500 4.500 6 7.500 6 11a6 6 0 0 1-12 0c0-3.500 2.500-6.500 6-11z', walk: 'M13.500 5.500a1.700 1.700 0 1 0 0-3.400 1.700 1.700 0 0 0 0 3.400zM10 21l2-6-2.500-2.500L11 8l3 1.500 1.500 2.500H18M11 8 8 9.500 7 12.500M12.500 15l2.500 2 1 4', moon: 'M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z', flame: 'M12 21c3.900 0 6.500-2.600 6.500-6.200 0-4.300-3.500-5.800-4-10.800-3 1.500-4.500 4-4.300 6.800C9 10 8.500 9 8.500 7.800 6.500 9.500 5.500 12 5.500 14.600 5.500 18.400 8.100 21 12 21z', gear: 'M12 15.200a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400zM4 12h2M18 12h2M12 4v2M12 18v2M6.300 6.300l1.500 1.500M16.200 16.200l1.500 1.500M17.700 6.300l-1.500 1.500M7.800 16.200l-1.500 1.500', lab: 'M9.500 3h5M10.500 3v6L5 18.500A1.700 1.700 0 0 0 6.500 21h11a1.700 1.700 0 0 0 1.500-2.500L13.500 9V3M7.500 15h9', heart: 'M12 20.500S3.500 15.500 3.500 9.300A4.800 4.800 0 0 1 12 6.500a4.800 4.800 0 0 1 8.500 2.800C20.500 15.500 12 20.500 12 20.500z', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.500V12l3 2', book: 'M5 4.500h10.500A3.500 3.500 0 0 1 19 8v12H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11', chart: 'M5 20V10M12 20V4M19 20v-7', star: 'M12 3.500l2.600 5.500 6 .8-4.400 4.200 1.100 6L12 17l-5.300 3 1.100-6L3.400 9.800l6-.8z', trash: 'M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13M10 11v5.500M14 11v5.500', pause: 'M8.500 5v14M15.500 5v14', edit: 'M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM14 6.500l3.500 3.500', file: 'M6 3.500h8l4.500 4.500v12.500H6zM14 3.500V8h4.500M9 13h6.500M9 16.500h6.500', link: 'M10 14a4 4 0 0 0 6 .3l3-3a4 4 0 0 0-5.700-5.700l-1.300 1.300M14 10a4 4 0 0 0-6-.3l-3 3a4 4 0 0 0 5.700 5.700l1.300-1.300', out: 'M12 15V4M8 7.500 12 3.500l4 4M5 13v6.500h14V13', play: 'M7.500 4.500v15l12-7.500z', swap: 'M4 8.500h14M14.500 5l3.500 3.500-3.500 3.500M20 15.500H6M9.500 12 6 15.500 9.500 19', spark: 'M12 3l2 6.500L20.500 12 14 14l-2 7-2-7-6.500-2L10 9.500z', pin: 'M12 21s6.500-6 6.500-11a6.500 6.500 0 0 0-13 0c0 5 6.500 11 6.500 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', up: 'M6 14l6-6 6 6', down: 'M6 10l6 6 6-6', grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01', copy: 'M9 9h10v11H9zM5 15V4h10', ban: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM6 6l12 12', menu: 'M4 7h16M4 12h16M4 17h16', dots: 'M5 12h.01M12 12h.01M19 12h.01', body: 'M12 6.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5 9.500c4 1 10 1 14 0M9.500 10.300V15l-1 6.500M14.500 10.300V15l1 6.500M9.500 15h5' };
export const Icon = ({ n, size = 24, w = 2 }: { n: string; size?: number; w?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={n === 'dots' || n === 'grip' ? 3.5 : w} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={I[n]} /></svg>;

/* ---------- sheets ---------- */
export const stack = signal<{ k: string; p: any; id: number }[]>([]); let sid = 0;
export const open = (k: string, p: any = {}) => { stack.value = [...stack.value, { k, p, id: ++sid }]; };
/** A closing sheet unmounts at once. What slides away is a lifeless copy of it, so no sheet ever renders after its data is gone. */
let host: HTMLDivElement | null = null;
const fade = (n: number) => {
  if (!host || still() || n < 1) return;
  for (const el of [...document.querySelectorAll<HTMLElement>('[data-sheet]')].slice(-n)) {
    const g = el.cloneNode(true) as HTMLElement, a = el.querySelectorAll<any>('input,textarea,select,.sb'), b = g.querySelectorAll<any>('input,textarea,select,.sb');
    g.removeAttribute('data-sheet'); g.className = 'ghost'; g.inert = true; g.setAttribute('aria-hidden', 'true'); g.querySelectorAll('[id]').forEach((x) => x.tagName !== 'radialGradient' && x.removeAttribute('id')); host.append(g);
    a.forEach((x, i) => { if (x.classList.contains('sb')) b[i].scrollTop = x.scrollTop; else if (x.type !== 'file') b[i].value = x.value; }); setTimeout(() => g.remove(), 230);
  }
};
export const close = (n = 1) => { fade(Math.min(n, stack.value.length)); stack.value = stack.value.slice(0, -n); };
export const closeAll = () => { fade(stack.value.length); stack.value = []; };
export const swap = (k: string, p: any = {}) => { stack.value = [...stack.value.slice(0, -1), { k, p, id: ++sid }]; };
export const registry: Record<string, ComponentType<any>> = {};
export function Sheets() { return <>{stack.value.map((s, i) => { const C = registry[s.k]; return <div key={s.id} data-sheet inert={i < stack.value.length - 1}><C {...s.p} /></div>; })}<div key="ghosts" ref={(x: HTMLDivElement | null) => { host = x; }} /></>; }
export function Sheet({ title, children, foot, full, tall, right, onClose, back }: { title: string; children: ComponentChildren; foot?: ComponentChildren; full?: boolean; tall?: boolean; right?: ComponentChildren; onClose?: () => void; back?: boolean }) {
  const r = useRef<HTMLDivElement>(null), from = useRef<Element | null>(null), c = onClose ?? (() => close());
  useEffect(() => { from.current = document.activeElement; r.current?.focus({ preventScroll: true }); return () => (from.current as HTMLElement)?.focus?.({ preventScroll: true }); }, []);
  return <div class="ov" onClick={(e) => e.target === e.currentTarget && c()} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), c())}><div class={`sheet ${full ? 'full' : ''} ${tall ? 'tall' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={r}><div class="sh">{back && <button class="ib p" style="margin-left:-12px" aria-label="Back" onClick={c}><Icon n="back" /></button>}<h2>{title}</h2>{right}{!back && <button class="ib" aria-label="Close" onClick={c}><Icon n="x" size={20} /></button>}</div><div class="sb">{children}</div>{foot && <div class="ft">{foot}</div>}</div></div>;
}
const note = signal<{ t: string; undo?: () => void; id: number; buddy?: boolean } | null>(null); let nt: any;
export const toast = (t: string, undo?: () => void, act?: Act) => { clearTimeout(nt); note.value = { t, undo, id: Date.now(), buddy: !!act }; if (act) setTimeout(() => react(act), 320); nt = setTimeout(() => (note.value = null), undo ? 6000 : 3200); };
export const Toast = () => <div aria-live="polite">{note.value && <div class="toast" key={note.value.id}>{note.value.buddy && <Buddy b={S.value.buddy} size={36} />}<span class="grow">{note.value.t}</span>{note.value.undo && <button onClick={() => { note.value!.undo!(); note.value = null; }}>Undo</button>}</div>}</div>;
registry.confirm = ({ title, body, yes, go, calm }: { title: string; body: string; yes: string; go: () => void; calm?: boolean }) => <Sheet title={title} foot={<><button class="btn q" onClick={() => close()}>Go back</button><button class="btn" style={calm ? '' : 'background:var(--bad);color:#fff'} onClick={() => { close(); go(); }}>{yes}</button></>}><p class="sub">{body}</p></Sheet>;
export const confirm = (title: string, body: string, yes: string, go: () => void, calm = false) => open('confirm', { title, body, yes, go, calm });
export const errText = (e: any) => (navigator.onLine === false ? 'You are offline. Try again when you have a connection.' : e?.message === 'Failed to fetch' || e instanceof TypeError ? 'Could not reach that service.' : String(e?.message ?? e));

/* ---------- small controls ---------- */
export const Seg = <T extends string | number>({ v, set, o, label }: { v: T; set: (v: T) => void; o: [T, string][]; label: string }) => { const at = o.findIndex(([k]) => k === v); return <div class="seg" role="group" aria-label={label}>{at >= 0 && <i class="pill" style={{ width: `calc((100% - 6px) / ${o.length})`, transform: `translateX(${at * 100}%)` }} />}{o.map(([k, t]) => <button key={k} class={v === k ? 'on' : ''} aria-pressed={v === k} onClick={() => set(k)}>{t}</button>)}</div>; };
export const Toggle = ({ on, set, label, sub }: { on: boolean; set: (v: boolean) => void; label: string; sub?: string }) => <div class="li"><div class="t"><b>{label}</b>{sub && <span class="xs sub">{sub}</span>}</div><button class="tg" role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)} /></div>;
export const F = ({ label, children }: { label: string; children: ComponentChildren }) => <label class="f"><span>{label}</span>{children}</label>;
/** Number box that lets you type freely and reports only valid numbers. */
export function Num({ v, set, unit, label, ph, min = 0, id }: { v: number | undefined | null; set: (n: number) => void; unit?: string; label: string; ph?: string; min?: number; id?: string }) {
  const show = (n?: number | null) => (n == null || !Number.isFinite(n) ? '' : String(Math.round(n * 100) / 100)); const [t, sT] = useState(show(v)); const mine = useRef<number | null>(null);
  useEffect(() => { if (v !== mine.current) sT(show(v)); }, [v]);
  return <div class="in"><input id={id} inputMode="decimal" aria-label={label} placeholder={ph} value={t} onFocus={(e) => e.currentTarget.select()} onInput={(e) => { const s = e.currentTarget.value.replace(',', '.').replace(/[^\d.-]/g, ''); sT(s); const n = s === '' ? 0 : Number(s); if (Number.isFinite(n) && n >= min) { mine.current = n; set(n); } }} />{unit && <i>{unit}</i>}</div>;
}
/** A number with a minus and a plus. Typing works too. */
export function Stepper({ v, set, step = 1, min = 0, max = Infinity, unit, label, ph }: { v: number | undefined; set: (n: number) => void; step?: number; min?: number; max?: number; unit?: string; label: string; ph?: string }) {
  const go = (d: number) => set(clamp(Math.round(((v ?? 0) + d * step) * 100) / 100, min, max));
  return <div class="stp"><button aria-label={`${label}, less`} disabled={(v ?? 0) <= min} onClick={() => go(-1)}>−</button><Num v={v} set={(n) => set(Math.min(n, max))} unit={unit} label={label} ph={ph} min={min} /><button aria-label={`${label}, more`} disabled={(v ?? 0) >= max} onClick={() => go(1)}>+</button></div>;
}
/** Rows that can be dragged by their handle. `row` gets the handle to place; move buttons stay available for everyone else. */
export function DragList<T>({ items, id, move, row, cls }: { items: T[]; id: (x: T, i: number) => string | number; move: (from: number, to: number) => void; row: (x: T, i: number, handle: ComponentChildren) => ComponentChildren; cls?: string }) {
  const box = useRef<HTMLDivElement>(null), at = useRef<number | null>(null), [drag, sd] = useState<number | null>(null);
  const over = (y: number) => { const rows = [...box.current!.children] as HTMLElement[], a = at.current!; for (let i = 0; i < rows.length; i++) { if (i === a) continue; const r = rows[i].getBoundingClientRect(), mid = r.top + r.height / 2; if ((i < a && y < mid) || (i > a && y > mid && (i === rows.length - 1 || y < rows[i + 1].getBoundingClientRect().top + 8))) return i; } return a; };
  const handle = (i: number) => <span class="grip" aria-hidden="true"
    onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); at.current = i; sd(i); }}
    onPointerMove={(e) => { if (at.current == null) return; const to = over(e.clientY); if (to !== at.current) { move(at.current, to); at.current = to; sd(to); } }}
    onPointerUp={() => { at.current = null; sd(null); }} onPointerCancel={() => { at.current = null; sd(null); }}><Icon n="grip" size={20} /></span>;
  return <div ref={box} class={cls}>{items.map((x, i) => <div key={id(x, i)} class={drag === i ? 'dragging' : ''}>{row(x, i, handle(i))}</div>)}</div>;
}
export const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Seven small day buttons, starting on Monday. */
export const Weekdays = ({ v, set, label }: { v: number[]; set: (v: number[]) => void; label: string }) => <div class="wds" role="group" aria-label={label}>{[1, 2, 3, 4, 5, 6, 0].map((d) => <button key={d} class={v.includes(d) ? 'on' : ''} aria-pressed={v.includes(d)} aria-label={WD[d]} onClick={() => set(v.includes(d) ? v.filter((x) => x !== d) : [...v, d])}>{WD[d].slice(0, 2)}</button>)}</div>;
export const Chips = <T extends string | number>({ v, set, o, wrap }: { v: T | T[]; set: (v: T) => void; o: [T, string][]; wrap?: boolean }) => <div class={`chips ${wrap ? 'w' : ''}`}>{o.map(([k, t]) => { const on = Array.isArray(v) ? v.includes(k) : v === k; return <button key={k} class={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => set(k)}>{t}</button>; })}</div>;
export function Ring({ v, size, w = 9, color, children, over }: { v: number; size: number; w?: number; color: string; children?: ComponentChildren; over?: boolean }) { const [up, su] = useState(still()), r = (size - w) / 2, c = 2 * Math.PI * r, k = up ? clamp(v || 0, 0, 1) : 0; useEffect(() => { const t = setTimeout(() => su(true), 60); return () => clearTimeout(t); }, []); return <div class="ring" style={{ width: size + 'px', height: size + 'px' }}><svg width={size} height={size} aria-hidden="true"><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`color-mix(in oklab, ${color} 17%, var(--card))`} stroke-width={w} /><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={over ? 'var(--warn)' : color} stroke-width={w} stroke-linecap="round" stroke-dasharray={c} stroke-dashoffset={c * (1 - k)} opacity={k ? 1 : 0} /></svg>{children}</div>; }
export const Meter = ({ v, color }: { v: number; color: string }) => <div class="bar"><i style={{ width: clamp(v * 100 || 0, 0, 100) + '%', background: color }} /></div>;
export const Busy = ({ t }: { t: string }) => <div class="row" role="status" style="justify-content:center;padding:18px"><span class="spin" /><span class="b">{t}</span></div>;
export const pickFile = (accept: string, capture?: boolean) => new Promise<File | null>((ok) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; if (capture) i.setAttribute('capture', 'environment'); i.style.display = 'none'; document.body.append(i); i.onchange = () => { ok(i.files?.[0] ?? null); i.remove(); }; i.oncancel = () => { ok(null); i.remove(); }; i.click(); });
export const Ext = ({ href, children }: { href: string; children: ComponentChildren }) => <a class="link" href={href} target="_blank" rel="noopener noreferrer">{children}</a>;

/* ---------- pictures ---------- */
export function Blob_({ k, alt = '', cls }: { k: string; alt?: string; cls?: string }) { const [u, s] = useState(''), [v, sv] = useState(false); useEffect(() => { let on = true; blobUrl(k).then((x) => on && s(x)); getBlob(k).then((b) => on && sv(!!b?.type.startsWith('video/'))); return () => { on = false; }; }, [k]); return !u ? <span /> : v ? <video class={cls} src={u} controls playsInline loop muted /> : <img class={cls} src={u} alt={alt} />; }
export function ExPic({ exId, media, thumb, name }: { exId?: string; media?: string; thumb?: boolean; name: string }) {
  const [bad, sB] = useState(false), strip = stripFor(exId), far = remoteFrames(exId), e = exById(exId);
  const inner = media ? <Blob_ k={media} alt={name} cls="one" /> : strip ? <><img class="st" src={strip} alt={`${name}, start and finish`} loading="lazy" />{!thumb && <img class="st fin" src={strip} alt="" />}</> : far && !bad && !thumb ? <><img class="one" src={far[0]} alt={name} onError={() => sB(true)} /><img class="one fin" src={far[1]} alt="" onError={(e) => e.currentTarget.remove()} /></> : e ? <BodyMap heat={Object.fromEntries([...e.secondary.map((m) => [m, 0.4]), ...e.primary.map((m) => [m, 1])])} size={thumb ? 46 : 210} /> : <Icon n="lift" />;
  return <div class={`ph ${thumb ? 'th' : ''} ${!media && !strip && !(far && !bad && !thumb) ? 'map' : ''}`}>{inner}</div>;
}

/* ---------- charts ---------- */
export interface Pt { x: number; y: number; label: string }
/** One measure over time: faint dots for readings, a line for the trend, crosshair on touch. */
export function Line({ dots, line, fmt, goal, label }: { dots: Pt[]; line: Pt[]; fmt: (n: number) => string; goal?: number; label: string }) {
  const r = useRef<HTMLDivElement>(null), [W, sW] = useState(320), [at, sA] = useState<number | null>(null), H = 168;
  useLayoutEffect(() => { const o = new ResizeObserver(() => r.current && sW(r.current.clientWidth)); o.observe(r.current!); return () => o.disconnect(); }, []);
  const ys = [...dots, ...line].map((p) => p.y).concat(goal ?? []), lo0 = Math.min(...ys), hi0 = Math.max(...ys), pad = Math.max((hi0 - lo0) * 0.14, 0.6), lo = lo0 - pad, hi = hi0 + pad, x0 = dots[0].x, x1 = dots[dots.length - 1].x || 1;
  const X = (x: number) => 8 + ((x - x0) / (x1 - x0 || 1)) * (W - 62), Y = (y: number) => 10 + (1 - (y - lo) / (hi - lo)) * (H - 40), i = at ?? dots.length - 1, t = line[i];
  return <div ref={r}><p class="tip num" aria-live="polite">{dots[i].label}: <b style="color:var(--ink)">{fmt(dots[i].y)}</b>{t ? `, trend ${fmt(t.y)}` : ''}</p><svg class="ch" height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}. Latest ${fmt(dots[dots.length - 1].y)}.`} onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(), px = e.clientX - b.left; let k = 0; dots.forEach((d, j) => { if (Math.abs(X(d.x) - px) < Math.abs(X(dots[k].x) - px)) k = j; }); sA(k); }} onPointerLeave={() => sA(null)}>
    {[lo0, hi0].map((y, k) => (k && hi0 - lo0 < 0.3 ? null : <g key={k}><line x1="8" x2={W - 54} y1={Y(y)} y2={Y(y)} stroke="var(--line)" /><text x={W - 48} y={Y(y) + 4}>{fmt(y)}</text></g>))}
    {goal != null && Math.abs(goal - lo0) > (hi - lo) * 0.09 && Math.abs(goal - hi0) > (hi - lo) * 0.09 && <text x={W - 48} y={Y(goal) + 4}>{fmt(goal)}</text>}{goal != null && <line x1="8" x2={W - 54} y1={Y(goal)} y2={Y(goal)} stroke="var(--fib)" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round" />}
    {line.length > 1 && <path class="draw" pathLength={1} d={'M' + line.map((p) => `${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('L')} fill="none" stroke="var(--acc-i)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" />}
    {dots.length < 70 && dots.map((d, j) => <circle key={j} cx={X(d.x)} cy={Y(d.y)} r="2.500" fill="var(--acc-i)" opacity=".4" />)}
    <line x1={X(dots[i].x)} x2={X(dots[i].x)} y1="6" y2={H - 28} stroke="var(--ink)" opacity={at == null ? 0 : 0.25} /><circle cx={X(dots[i].x)} cy={Y((t ?? dots[i]).y)} r="6" fill="var(--acc-i)" stroke="var(--card)" stroke-width="2.500" />
    <text x="8" y={H - 6}>{dots[0].label}</text>{dots.length > 2 && <text x={W - 54} y={H - 6} text-anchor="end">{dots[dots.length - 1].label}</text>}</svg></div>;
}
export interface Col { key: string; label: string; parts: [number, string][]; on?: boolean; aria: string }
export function Bars({ cols, goal, pick, max }: { cols: Col[]; goal?: number; pick?: (k: string) => void; max?: number }) { const tot = cols.map((c) => c.parts.reduce((a, p) => a + p[0], 0)), m = Math.max(max ?? 0, goal ?? 0, ...tot) * 1.06 || 1, h = 106; return <div class="bars">{goal ? <div class="goal" style={{ bottom: 26 + (goal / m) * h + 'px' }} /> : null}{cols.map((c) => <button key={c.key} class={c.on ? 'on' : ''} aria-label={c.aria} onClick={() => pick?.(c.key)}><span class="k">{[...c.parts].reverse().map(([v, col], i) => (v > 0 ? <i key={i} style={{ height: Math.max(2, (v / m) * h) + 'px', background: col }} /> : null))}</span>{c.label}</button>)}</div>; }
export { useSignal }; export type { JSX };
