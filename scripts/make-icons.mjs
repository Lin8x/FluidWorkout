// Draws the app icons from the buddy. Run `npx vite --port 5199` first.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] }), p = await b.newPage(), R = 'android/app/src/main/res/';
const shot = async (s, k, bg, path) => { await p.setViewportSize({ width: s, height: s }); await p.goto(`http://localhost:5199/dev/icon.html?s=${s}&k=${k}${bg ? `&bg=${encodeURIComponent(bg)}` : ''}`); await p.waitForSelector('svg'); await p.screenshot({ path, omitBackground: true }); };
for (const [d, n] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) { await shot(108 * n, 0.56, '', `${R}mipmap-${d}/ic_launcher_foreground.png`); for (const f of ['ic_launcher', 'ic_launcher_round']) await shot(48 * n, 0.86, '#e9ecff', `${R}mipmap-${d}/${f}.png`); }
for (const n of ['', '-1', '-2']) await shot(2732, 0.2, '#e9ecff', `ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732${n}.png`);
await shot(1024, 0.72, '#e9ecff', 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'); await b.close();
