import { render } from 'preact'; import { Buddy } from '../src/ui/Buddy';
const q = new URLSearchParams(location.search), s = +q.get('s')!, k = +q.get('k')!;
render(<div style={{ width: s + 'px', height: s + 'px', background: q.get('bg') ?? 'transparent', display: 'grid', placeItems: 'center' }}><Buddy b={{ species: 'wolf', color: '#7c8cff', wear: 'none', name: '' }} size={Math.round(s * k)} still /></div>, document.getElementById('a')!);
