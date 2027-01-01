import shapes from '../data/body.json';
import { SHAPES } from '../lib/exercises';
const F = shapes as { front: Record<string, string[]>; back: Record<string, string[]> };
/** Front and back body map. `heat` is 0 to 1 per muscle name. */
export function BodyMap({ heat, onPick, size = 150 }: { heat: Record<string, number>; onPick?: (m: string) => void; size?: number }) {
  const val: Record<string, number> = {}, who: Record<string, string> = {}; for (const [m, ss] of Object.entries(SHAPES)) for (const s of ss) { who[s] ??= m; if (heat[m]) val[s] = Math.max(val[s] ?? 0, heat[m]); }
  const view = (side: 'front' | 'back') => <svg viewBox="-3 -2 106 204" height={size} aria-hidden="true">{Object.entries(F[side]).map(([s, ps]) => ps.map((p, i) => <polygon key={s + i} points={p} class={onPick && who[s] ? 'tapm' : ''} onClick={onPick && who[s] ? () => onPick(who[s]) : undefined} stroke-width="1.800" stroke-linejoin="round" style={{ fill: val[s] ? `color-mix(in oklab, var(--accent) ${Math.round(25 + val[s] * 75)}%, var(--body))` : 'var(--body)', stroke: val[s] ? `color-mix(in oklab, var(--accent) ${Math.round(25 + val[s] * 75)}%, var(--body))` : 'var(--body)' }} />))}</svg>;
  return <div class="bodymap" role="img" aria-label={'Muscles: ' + (Object.keys(heat).join(', ') || 'none')}>{view('front')}{view('back')}</div>;
}
