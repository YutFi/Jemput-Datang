// Re-renders assets/img/scene.webp from tools/scene-source.html.
// The watercolour look uses SVG filters (turbulence + displacement) that are slow on phones,
// so the scenery is painted once here and shipped as a transparent image.
//
// Needs: Node 22+, Google Chrome (or Chromium), Python 3 with Pillow.
// Usage (from the repo root):
//   python3 -m http.server 8765 &        # serve the repo
//   node tools/prerender_scene.mjs       # writes assets/img/scene.webp
// Optional env: CHROME=/path/to/chrome  URL=http://127.0.0.1:8765/tools/scene-source.html
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';

const CHROME = process.env.CHROME || 'google-chrome';
const URL = process.env.URL || 'http://127.0.0.1:8765/tools/scene-source.html';
const PORT = 9341, W = 480, H = 860, SCALE = 2;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/prerender-scene-prof', 'about:blank'], { stdio: 'ignore' });

let targets;
for (let i = 0; i < 60; i++) {
  try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if (targets.length) break; } catch (e) {}
  await sleep(250);
}
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: SCALE, mobile: false });
await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
await send('Page.navigate', { url: URL });
await sleep(2500);
const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, clip: { x: 0, y: 0, width: W, height: H, scale: 1 } });
const png = '/tmp/scene.png';
fs.writeFileSync(png, Buffer.from(shot.result.data, 'base64'));
ws.close(); chrome.kill();

// PNG -> WebP (keeps the transparency above the hills, where the sky video shows through)
execFileSync('python3', ['-c',
  'import sys; from PIL import Image; Image.open(sys.argv[1]).save(sys.argv[2], "WEBP", quality=82, method=6)',
  png, 'assets/img/scene.webp'], { stdio: 'inherit' });
console.log('wrote assets/img/scene.webp');
process.exit(0);
