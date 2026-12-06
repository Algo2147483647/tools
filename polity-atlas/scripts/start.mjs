import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 12)) {
  console.error('Node.js 22.12 or newer is required.'); process.exit(1);
}
const args = process.argv.slice(2);
const port = Number(args.find(arg => arg !== '--no-open') ?? 5173);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('Port must be an integer between 1 and 65535.'); process.exit(1);
}
const run = (command, args, shell = false) => new Promise((resolve, reject) => {
  const child = spawn(command, args, { cwd: root, stdio: 'inherit', shell });
  child.once('error', reject);
  child.once('exit', code => resolve(code ?? 1));
});
try {
  if (!existsSync('node_modules/vite/bin/vite.js')) {
    console.log('Installing project dependencies...');
    const code = await run(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['ci'], process.platform === 'win32');
    if (code !== 0) process.exit(code);
  }
  console.log(`Polity Atlas: http://127.0.0.1:${port}/  (Ctrl+C to stop)`);
  process.exitCode = await run(process.execPath, [
    'node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort',
    ...(args.includes('--no-open') ? [] : ['--open']),
  ]);
} catch (error) {
  console.error(error.message); process.exitCode = 1;
}
