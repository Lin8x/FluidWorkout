/**
 * Petting, as one cancellable state. Each pet restarts it. The resting line and mood come back
 * only after the last reaction has ended, plus a short pause, so nothing cuts a reaction off.
 */
export type PetKind = 'tap' | 'rapid' | 'hold';
export interface PetState { kind: PetKind; act: string; word: string; n: number }
export interface PetOptions {
  reactions: string[];
  words: string[];
  /** How long a reaction lasts, in milliseconds. */
  lasts: (act: string) => number;
  play: (act: string) => void;
  stop: () => void;
  change: (s: PetState | null) => void;
  random?: () => number;
  now?: () => number;
}
export const REST_MS = 900;
export const HOLD_MS = 450;
const RAPID_TAPS = 4, RAPID_MS = 1300;

/** Picks at random, but never one of the last few picks. */
export function noRepeat<T>(list: T[], remember = 1, random: () => number = Math.random): () => T {
  const past: T[] = [];
  return () => {
    const keep = Math.min(remember, list.length - 1), fresh = list.filter((x) => !past.slice(-keep || past.length).includes(x));
    const from = keep > 0 ? fresh : list, x = from[Math.floor(random() * from.length)];
    past.push(x); if (past.length > remember) past.shift();
    return x;
  };
}

export function petting(o: PetOptions) {
  const now = o.now ?? Date.now, act = noRepeat(o.reactions, 3, o.random), word = noRepeat(o.words, 4, o.random);
  let rest: ReturnType<typeof setTimeout> | undefined, press: ReturnType<typeof setTimeout> | undefined;
  let taps: number[] = [], n = 0, holding = false, dizzyUntil = 0;
  const settle = (ms: number) => { clearTimeout(rest); rest = setTimeout(() => o.change(null), ms + REST_MS); };
  const show = (kind: PetKind, a: string, w: string) => { o.play(a); o.change({ kind, act: a, word: w, n: ++n }); };
  const tap = () => {
    const t = now(); taps = [...taps.filter((x) => t - x < RAPID_MS), t];
    if (taps.length >= RAPID_TAPS) {
      // Keep one dizzy spell going instead of restarting it on every extra tap.
      if (t >= dizzyUntil) { dizzyUntil = t + o.lasts('dizzy'); show('rapid', 'dizzy', 'Whoa. Everything is spinning.'); }
      settle(dizzyUntil - t); return;
    }
    const a = act(); show('tap', a, word()); settle(o.lasts(a));
  };
  const endHold = () => { holding = false; o.stop(); settle(0); };
  return {
    tap,
    down() { clearTimeout(press); press = setTimeout(() => { holding = true; taps = []; clearTimeout(rest); show('hold', 'purr', 'Do not stop. This is the life.'); }, HOLD_MS); },
    /** Ends a press. Returns true when it was a hold, so the click that follows is not a tap too. */
    up(): boolean { clearTimeout(press); if (!holding) return false; endHold(); return true; },
    dispose() { clearTimeout(rest); clearTimeout(press); if (holding) o.stop(); holding = false; },
  };
}
