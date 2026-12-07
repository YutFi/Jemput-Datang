// Renders tools/og-image.html to assets/img/og-image.jpg (1200x630, the link-share picture).
// Needs Node 22+, Google Chrome/Chromium and a local server on port 8765 (python3 -m http.server 8765).
// Usage from the repo root:  node tools/make_og.mjs      Optional: CHROME=/path/to/chrome
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';

const PORT = 9391, URL = process.env.URL || 'http://127.0.0.1:8765/tools/og-image.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/make-og-prof', 'about:blank'], { stdio: 'ignore' });
let targets;
for (let i = 0; i < 60; i++) { try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if (targets.length) break; } catch (e) {} await sleep(250); }
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: URL });
await sleep(3500);   // let the web fonts load
await send('Runtime.evaluate', { expression: 'document.fonts.ready', awaitPromise: true });
const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 } });
fs.writeFileSync('/tmp/og-image.png', Buffer.from(shot.result.data, 'base64'));
ws.close(); chrome.kill();
execFileSync('python3', ['-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2], "JPEG", quality=88, optimize=True)', '/tmp/og-image.png', 'assets/img/og-image.jpg'], { stdio: 'inherit' });
console.log('wrote assets/img/og-image.jpg');
process.exit(0);
