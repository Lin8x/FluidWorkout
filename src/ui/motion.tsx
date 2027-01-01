import { render } from 'preact';
import { signal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { num } from '../lib/util';
export const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Something happened that the buddy should react to. */
export type Act = 'hop' | 'munch' | 'flex' | 'pet' | 'sip';
export const act = signal<{ k: Act; n: number } | null>(null);
export const react = (k: Act) => { act.value = { k, n: (act.value?.n ?? 0) + 1 }; };
const MOVES: Record<Act, [Keyframe[], number, number?]> = {
  hop: [[{ transform: 'none' }, { transform: 'scale(1.1,.86)', offset: 0.16 }, { transform: 'translateY(-20px) scale(.94,1.08)', offset: 0.42 }, { transform: 'scale(1.08,.9)', offset: 0.7 }, { transform: 'translateY(-5px)', offset: 0.84 }, { transform: 'none' }], 760],
  munch: [[{ transform: 'none' }, { transform: 'scale(1.07,.92)' }, { transform: 'scale(.97,1.04)' }, { transform: 'none' }], 260, 4],
  sip: [[{ transform: 'none' }, { transform: 'rotate(-9deg) translateY(-3px)', offset: 0.35 }, { transform: 'rotate(-9deg) translateY(-3px)', offset: 0.65 }, { transform: 'none' }], 800],
  flex: [[{ transform: 'none' }, { transform: 'rotate(-10deg) scale(1.06)', offset: 0.25 }, { transform: 'rotate(10deg) scale(1.06)', offset: 0.55 }, { transform: 'rotate(-5deg) scale(1.03)', offset: 0.8 }, { transform: 'none' }], 900],
  pet: [[{ transform: 'none' }, { transform: 'rotate(-7deg) scale(1.06,.94)' }, { transform: 'rotate(7deg) scale(1.06,.94)' }, { transform: 'rotate(-4deg)' }, { transform: 'none' }], 620],
};
/** Plays reactions on the element. Only what happens while it is on screen counts. */
export function useReact(on: boolean) {
  const r = useRef<SVGGElement>(null), seen = useRef(act.peek()?.n ?? 0), a = act.value;
  useEffect(() => { if (!on || !a || a.n === seen.current) return; seen.current = a.n; if (still()) return; const [f, duration, iterations = 1] = MOVES[a.k]; r.current?.animate?.(f, { duration, iterations, easing: 'ease-in-out' }); }, [a?.n]);
  return r;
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
