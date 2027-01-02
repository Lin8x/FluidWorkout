import { signal } from '@preact/signals';
import { S } from '../lib/store';
import { buzz, remind, unremind } from '../lib/platform';
import type { Track } from '../lib/gps';

/** What the timer bar is counting: a pause, or a timed set that ticks itself off at the end. */
export interface Timer { end: number; total: number; work?: { k: number; j: number } }
export const timer = signal<Timer | null>(null), now = signal(Date.now());
export const trk = signal<{ t: Track; stop: () => void; n: number; acc?: number } | null>(null), walkErr = signal('');
let onWork: ((w: { k: number; j: number }) => void) | undefined;
export const whenWorkEnds = (f: typeof onWork) => { onWork = f; };
setInterval(() => {
  if (S.value.live || timer.value || trk.value) now.value = Date.now();
  const t = timer.value; if (t && Date.now() >= t.end) { timer.value = null; buzz('ok'); if (t.work) onWork?.(t.work); }
}, 500);
export const startRest = (sec: number) => { if (sec <= 0) return; timer.value = { end: Date.now() + sec * 1000, total: sec }; now.value = Date.now(); remind(72, 'Rest is over', 'Time for the next set.', new Date(Date.now() + sec * 1000)).catch(() => {}); };
export const startWork = (sec: number, work: { k: number; j: number }) => { unremind(72); timer.value = { end: Date.now() + sec * 1000, total: sec, work }; now.value = Date.now(); };
export const endTimer = () => { timer.value = null; unremind(72); };
