import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
const out = process.argv.includes('sample') ? 'dist-test/' : 'dist-web/';
/** Browser preview: no outside network, no GPS, no health apps. Packed into a handful of files. */
const pack = { name: 'pack', closeBundle() {
  for (const f of ['foods.json', 'brands.bin', 'exercises.json']) copyFileSync('public/' + f, out + f);
  writeFileSync(out + 'ex.json', JSON.stringify(Object.fromEntries(readdirSync('public/ex').map((f) => [f.replace('.webp', ''), readFileSync('public/ex/' + f, 'base64')]))));
} };
export default defineConfig({ base: './', mode: 'preview', publicDir: false, plugins: [preact(), pack], build: { target: 'es2022', outDir: out, assetsInlineLimit: 200_000, chunkSizeWarningLimit: 3000, rolldownOptions: { output: { codeSplitting: false, entryFileNames: 'app.js', assetFileNames: 'app[extname]' } } } });
