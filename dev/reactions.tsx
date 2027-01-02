/** Every pet reaction on every species, frozen part way through, to look over by eye. ?at=0.5 */
import '../src/styles.css';
import { render } from 'preact';
import { Buddy, SPECIES } from '../src/ui/Buddy';
import { react } from '../src/ui/motion';
import { PET_ACTS, REACTIONS, type Act } from '../src/ui/reactions';
const at = Number(new URLSearchParams(location.search).get('at') ?? 0.5), acts: Act[] = [...PET_ACTS, 'dizzy', 'purr', 'munch', 'flex'];
document.body.style.cssText = 'overflow:auto;background:#fff;color:#111'; document.documentElement.dataset.theme = 'light';
const root = document.getElementById('a')!; root.style.cssText = 'display:block;height:auto';
for (const k of acts) {
  const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:6px;align-items:center;padding:14px 4px'; root.append(row);
  render(<><b style="width:70px;font-size:13px">{k}</b>{SPECIES.map(([s, , c]) => <Buddy b={{ species: s, color: c, wear: 'none', name: s }} size={84} />)}</>, row);
  await new Promise((r) => setTimeout(r, 60)); react(k); await new Promise((r) => setTimeout(r, 60));
  for (const a of row.getAnimations({ subtree: true })) { a.pause(); if (!(a instanceof CSSAnimation)) a.currentTime = at * REACTIONS[k].ms; }
  // Freeze the drawing so the next reaction does not play here too.
  const copy = row.cloneNode(true) as HTMLElement, live = row.querySelectorAll('*'); copy.querySelectorAll<HTMLElement>('*').forEach((e, i) => { const c = getComputedStyle(live[i]); e.style.animation = 'none'; if (/^(g|path)$/i.test(e.tagName) && c.transform !== 'none') { e.style.transform = c.transform; e.style.transformOrigin = c.transformOrigin; } e.style.opacity = c.opacity; }); render(null, row); row.replaceWith(copy);
}
document.title = 'ready';
