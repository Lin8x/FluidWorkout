import { render } from 'preact'; import { Buddy, SPECIES, WEAR } from '../src/ui/Buddy'; import { BodyMap } from '../src/ui/Figure';
render(<div><div class="r">{SPECIES.map(([s, n, c]) => <div class="c"><Buddy b={{ species: s, color: c, wear: 'none', name: n }} size={110} still />{n}</div>)}</div>
<div class="r">{WEAR.map(([w], i) => <Buddy b={{ species: SPECIES[i][0], color: SPECIES[i][2], wear: w, name: '' }} size={100} still mood={(['happy','sleepy','proud','hungry','strong','calm','thinking','happy'] as const)[i]} />)}</div>
<BodyMap heat={{ chest: 1, triceps: 0.5, lats: 0.7 }} /></div>, document.getElementById('a')!);
