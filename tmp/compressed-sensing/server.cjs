'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const args = process.argv.slice(2), pos = args.indexOf('--port');
const requested = pos >= 0 ? Number(args[pos + 1]) : 4191;
if (!Number.isInteger(requested) || requested < 1 || requested > 65535) { console.error('Port must be 1–65535.'); process.exit(1); }
const assets = { '/': ['index.html', 'text/html'], '/index.html': ['index.html', 'text/html'], '/styles.css': ['styles.css', 'text/css'], '/app.js': ['app.js', 'text/javascript'], '/core.js': ['core.js', 'text/javascript'], '/worker.js': ['worker.js', 'text/javascript'] };
for (const file of ['signals.html', 'audio.css', 'audio-app.js', 'audio-engine.js', 'audio-worker.js']) assets['/' + file] = [file, file.endsWith('.html') ? 'text/html' : file.endsWith('.css') ? 'text/css' : 'text/javascript'];
for (const sample of ['chords', 'pluck', 'transients']) assets['/samples/' + sample + '.wav'] = ['samples/' + sample + '.wav', 'audio/wav'];
for (const file of ['model-data.js','learned-phi.json','training-report.json','dataset-manifest.json']) assets['/models/'+file]=['models/'+file,file.endsWith('.js')?'text/javascript':'application/json'];
assets['/matrix-view.js']=['matrix-view.js','text/javascript'];
const server = http.createServer((req, res) => {
  const asset = assets[(req.url || '/').split('?')[0]];
  if (!asset) { res.writeHead(404); return res.end('Not found'); }
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); return res.end(); }
  fs.readFile(path.join(__dirname, asset[0]), (error, bytes) => {
    if (error) { res.writeHead(500); return res.end('Unable to read asset'); }
    res.writeHead(200, { 'Content-Type': asset[1] + '; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(req.method === 'HEAD' ? undefined : bytes);
  });
});
let port = requested;
server.on('error', error => {
  if (error.code === 'EADDRINUSE' && port < Math.min(65535, requested + 20)) { port++; server.listen(port, '127.0.0.1'); }
  else { console.error(error.message); process.exit(1); }
});
server.on('listening', () => {
  const url = `http://127.0.0.1:${port}`; console.log(`CS Lab: ${url}\nPress Ctrl+C to stop.`);
  if (args.includes('--open')) {
    const command = process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
    const child = spawn(command, [url], { detached: true, stdio: 'ignore', windowsHide: true }); child.on('error', () => console.log(`Open ${url} in your browser.`)); child.unref();
  }
});
server.listen(port, '127.0.0.1');
