import { registerPlugin } from '@capacitor/core';
import { native } from './platform';
import type { Walk } from './types';
import { moveKcal } from './nutrition';
import { uid } from './util';
export interface Fix { lat: number; lon: number; acc: number; t: number }
const R = 6371000, rad = Math.PI / 180;
export const metres = (a: Fix, b: Fix) => { const dx = (b.lon - a.lon) * rad * Math.cos(((a.lat + b.lat) / 2) * rad), dy = (b.lat - a.lat) * rad; return Math.hypot(dx, dy) * R; };
const MAX = { walk: 4, run: 9, ride: 25 };
/** Turns noisy GPS fixes into distance. Ignores poor fixes, standing-still jitter and impossible jumps. */
export class Track {
  m = 0; path: [number, number][] = []; private last?: Fix; start = Date.now(); constructor(public kind: Walk['kind'] = 'walk') {}
  push(f: Fix) {
    if (!(f.acc <= 30)) return false;
    if (!this.last) { this.last = f; this.path.push([f.lat, f.lon]); return true; }
    const d = metres(this.last, f), dt = (f.t - this.last.t) / 1000;
    if (dt <= 0 || d / dt > MAX[this.kind]) { if (dt > 60) this.last = f; return false; }
    if (d < Math.max(5, f.acc * 0.5)) return false;
    this.m += d; this.last = f; this.path.push([+f.lat.toFixed(5), +f.lon.toFixed(5)]); return true;
  }
  finish(kg: number, heightCm: number): Walk { const end = Date.now(); return { id: uid(), start: this.start, end, m: Math.round(this.m), steps: this.kind === 'ride' ? 0 : Math.round(this.m / ((heightCm / 100) * (this.kind === 'run' ? 0.6 : 0.414))), kcal: moveKcal(this.m, (end - this.start) / 60000, kg, this.kind), path: this.path, kind: this.kind }; }
}
/** Start location updates; they keep coming with the screen off on phones. Returns a stop function. */
export async function watch(on: (f: Fix) => void, fail: (msg: string) => void): Promise<() => void> {
  const no = 'Location is off for FluidWorkout. Turn it on in your phone settings to measure walks.';
  if (native) {
    const BG = registerPlugin<any>('BackgroundGeolocation');
    const id = await BG.addWatcher({ backgroundTitle: 'Measuring your walk', backgroundMessage: 'Tap to return to FluidWorkout.', requestPermissions: true, stale: false, distanceFilter: 5 }, (l: any, e: any) => (e ? fail(e.code === 'NOT_AUTHORIZED' ? no : 'Could not get your location.') : l && on({ lat: l.latitude, lon: l.longitude, acc: l.accuracy, t: l.time ?? Date.now() })));
    return () => void BG.removeWatcher({ id });
  }
  if (!navigator.geolocation) { fail('This browser has no location service.'); return () => {}; }
  const id = navigator.geolocation.watchPosition((p) => on({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, t: p.timestamp }), (e) => fail(e.code === 1 ? no : 'Could not get your location.'), { enableHighAccuracy: true });
  return () => navigator.geolocation.clearWatch(id);
}
