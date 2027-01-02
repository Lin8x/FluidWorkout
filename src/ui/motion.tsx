import { render } from 'preact';
import { signal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { num } from '../lib/util';
import { REACTIONS, type Act, type Face, type Reaction } from './reactions';
export const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Something happened that the buddy should react to. */
export type { Act };
export const act = signal<{ k: Act; n: number } | null>(null);
let count = 0;
export const react = (k: Act) => { act.value = { k, n: ++count }; };
/** Ends a looping reaction, such as the one for press and hold. */
export const calm = () => { act.value = null; };
/** Plays reactions on the parts inside the element. Only what happens while it is on screen counts. */
export function useReact(on: boolean): { ref: { current: SVGGElement | null }; face: Face | null; busy: boolean } {
  const ref = useRef<SVGGElement>(null), seen = useRef(count), run = useRef<{ stop: () => void } | null>(null), [now, sn] = useState<Reaction | null>(null), a = act.value;
  useEffect(() => {
    if (!on) return;
    if (!a) { run.current?.stop(); return; }
    if (a.n <= seen.current) return;
    seen.current = a.n; run.current?.stop();
    const r: Reaction = REACTIONS[a.k], quiet = still();
    const anims = quiet || !ref.current ? [] : Object.entries(r.parts).flatMap(([part, frames]) => [...(part === 'act' ? [ref.current!] : ref.current!.querySelectorAll(`.bd-${part}`))].map((el) => el.animate?.(frames as Keyframe[], { duration: r.ms, iterations: r.loop ? Infinity : 1, easing: 'ease-in-out' })));
    const t = r.loop ? 0 : setTimeout(() => run.current?.stop(), r.ms);
    run.current = { stop: () => { clearTimeout(t); anims.forEach((x) => x?.cancel()); run.current = null; sn(null); } };
    sn(r);
  }, [a?.n]);
  useEffect(() => () => run.current?.stop(), []);
  return { ref, face: now?.face ?? null, busy: !!now };
}
/** Small hearts that float up when the buddy is petted. */
export function Hearts({ n }: { n: number }) { return n ? <span class="hearts" key={n} aria-hidden="true">{[-26, 0, 24].map((x, i) => <svg key={i} width="18" height="18" viewBox="0 0 24 24" style={{ marginLeft: x - 9 + 'px', animationDelay: i * 90 + 'ms' }}><path fill="#ff5c7a" d="M12 20.500S3.500 15.500 3.500 9.300A4.800 4.800 0 0 1 12 6.500a4.800 4.800 0 0 1 8.500 2.800C20.500 15.500 12 20.500 12 20.500z" /></svg>)}</span> : null; }
const shown = new Map<string, number>();
/** A number that rolls to its new value. With an id it continues from what was last shown. */
export function Count({ v, id, f = (n: number) => num(n) }: { v: number; id?: string; f?: (n: number) => string }) {
  const from = useRef(id && shown.has(id) ? shown.get(id)! : 0), [x, sx] = useState(() => (still() ? v : from.current));
  useLayoutEffect(() => { if (id) shown.set(id, v); const a = from.current; if (still() || a === v) { from.current = v; sx(v); return; } const t0 = performance.now(); let h = 0; const go = (t: number) => { const k = Math.min(1, Math.max(0, (t - t0) / 650)), e = 1 - (1 - k) ** 3; from.current = a + (v - a) * e; sx(k === 1 ? v : from.current); if (k < 1) h = requestAnimationFrame(go); }; h = requestAnimationFrame(go); const end = setTimeout(() => { from.current = v; sx(v); }, 900); return () => { cancelAnimationFrame(h); clearTimeout(end); }; }, [v]);
  return <span>{f(x)}</span>;
}
function Bits() {
  const C = ['var(--accent)', '#ef5b74', '#f2b632', '#35b8a6', '#4a90f0'];
  return <div class="conf" aria-hidden="true">{Array.from({ length: 44 }, (_, i) => { const r = (k: number) => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1; return <i key={i} style={{ left: 50 + (r(1) - 0.5) * 24 + '%', background: C[i % 5], width: 6 + r(2) * 5 + 'px', height: 9 + r(3) * 7 + 'px', borderRadius: i % 3 ? '2px' : '50%', '--x': (r(4) - 0.5) * 420 + 'px', '--y': -130 - r(5) * 190 + 'px', '--r': (r(6) - 0.5) * 1400 + 'deg', animationDelay: r(7) * 160 + 'ms' } as any} />; })}</div>;
}
/** Drawn over the whole app, because a sheet would cut it off at its edge. */
export function Confetti() {
  useEffect(() => { if (still()) return; const d = document.createElement('div'); document.querySelector('.app')?.append(d); render(<Bits />, d); const off = () => { render(null, d); d.remove(); }, t = setTimeout(off, 2800); return () => { clearTimeout(t); off(); }; }, []); return null;
}
