import { useEffect, useRef } from 'preact/hooks';
import { S, ready, saveError } from './lib/store';
import { Icon, Sheets, Toast, open, close, stack } from './ui/kit';
import { tab, type Tab } from './views/nav';
import { Today } from './views/today'; import { FoodTab } from './views/food'; import { TrainTab } from './views/train'; import { YouTab } from './views/you'; import { Onboard } from './views/onboard';
import { native } from './lib/platform';
const T: [Tab, string, string][] = [['today', 'home', 'Today'], ['food', 'food', 'Food'], ['train', 'lift', 'Train'], ['you', 'you', 'You']];
export function App() {
  const s = S.value, t = tab.value, at = T.findIndex((x) => x[0] === t), was = useRef(at), dx = useRef(0);
  if (at !== was.current) { dx.current = at > was.current ? 22 : -22; was.current = at; }
  useEffect(() => { const r = document.documentElement; s.theme === 'auto' ? r.removeAttribute('data-theme') : r.setAttribute('data-theme', s.theme); r.style.setProperty('--accent', s.buddy.color); }, [s.theme, s.buddy.color]);
  useEffect(() => { if (!native) return; let off = () => {}; import('@capacitor/app').then(async ({ App: A }) => { const a = await A.addListener('backButton', () => { if (stack.value.length) close(); else if (tab.value !== 'today') tab.value = 'today'; else A.minimizeApp(); }); const b = await A.addListener('appStateChange', (x) => { if (x.isActive) import('./lib/health').then((h) => h.sync(3)).catch(() => {}); }); off = () => { a.remove(); b.remove(); }; import('./lib/health').then((h) => h.sync(7)).catch(() => {}); }); return () => off(); }, []);
  if (!ready.value) return <div class="app" />;
  if (!s.onboarded) return <div class="app"><Onboard /><Sheets /><Toast /></div>;
  return <div class="app"><div class="scroll" key={t} style={{ '--dx': dx.current + 'px' } as any} inert={stack.value.length > 0}>{saveError.value && <p class="note w" role="alert" style="margin:calc(var(--st) + 10px) 16px 0">Saving is not working: {saveError.value} Export a backup from Settings.</p>}<main>{t === 'today' ? <Today /> : t === 'food' ? <FoodTab /> : t === 'train' ? <TrainTab /> : <YouTab />}</main></div>
    <nav class="tabs" aria-label="Main" inert={stack.value.length > 0}>{T.slice(0, 2).map(B)}<button class="plus" aria-label="Add food" onClick={() => open('add')}><Icon n="plus" size={28} w={2.400} /></button>{T.slice(2).map(B)}</nav><Sheets /><Toast /></div>;
  function B([k, i, n]: [Tab, string, string]) { return <button key={k} class={t === k ? 'on' : ''} aria-current={t === k ? 'page' : undefined} onClick={() => (tab.value = k)}><Icon n={i} />{n}</button>; }
}
