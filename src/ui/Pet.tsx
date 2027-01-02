import { useEffect, useRef, useState } from 'preact/hooks';
import { S } from '../lib/store';
import { petting, type PetState } from '../lib/petting';
import { buzz } from '../lib/platform';
import { Buddy, type Mood } from './Buddy';
import { Hearts, calm, react } from './motion';
import { PET_ACTS, PET_WORDS, lasts, type Act } from './reactions';

/** One petting session per place the buddy can be petted. `now` is null while he is at rest. */
export function usePet() {
  const [now, sn] = useState<PetState | null>(null), c = useRef<ReturnType<typeof petting> | null>(null);
  c.current ??= petting({ reactions: PET_ACTS, words: PET_WORDS, lasts, play: (k) => react(k as Act), stop: calm, change: sn });
  useEffect(() => () => c.current!.dispose(), []);
  return { now, c: c.current! };
}
export function PetBuddy({ pet, mood, size }: { pet: ReturnType<typeof usePet>; mood?: Mood; size: number }) {
  const b = S.value.buddy, held = useRef(false), { now, c } = pet, up = () => { if (c.up()) held.current = true; };
  return <button class="pet" aria-label={`Pet ${b.name || 'your buddy'}`}
    onPointerDown={() => { held.current = false; c.down(); }} onPointerUp={up} onPointerLeave={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}
    onClick={() => { if (held.current) { held.current = false; return; } c.tap(); buzz(); }}>
    <Hearts n={now && now.kind !== 'rapid' ? now.n : 0} /><Buddy b={b} mood={mood} size={size} />
  </button>;
}
