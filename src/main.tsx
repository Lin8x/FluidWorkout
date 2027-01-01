import '@fontsource-variable/figtree';
import './styles.css';
import { render } from 'preact';
import { App } from './app';
import { boot } from './lib/store';
import { loadFoods } from './lib/foods';
import { loadExercises } from './lib/exercises';
render(<App />, document.getElementById('app')!);
boot().then(async () => { await Promise.all([loadFoods(), loadExercises()]); if (import.meta.env.MODE === 'sample') (await import('../dev/sample')).sample(); });
