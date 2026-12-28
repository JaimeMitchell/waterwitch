const { spawn } = require('node:child_process');
const { existsSync } = require('node:fs');
const path = require('node:path');

const backend = path.resolve(__dirname, '../../water_witch_back');
const python = path.resolve(backend, '../.venv/bin/python');
if (!existsSync(python)) {
  console.error('Run npm run setup from the WaterWitch root first.');
  process.exit(1);
}

const reactStart = require.resolve('react-scripts/scripts/start');
// Give Flask and its reloader a process group so they stop together.
const api = spawn(python, ['dev.py'], {
  cwd: backend, stdio: 'inherit', detached: true,
});
const web = spawn(process.execPath, [reactStart], {
  stdio: 'inherit',
  env: { ...process.env, HOST: 'localhost', PORT: '3000', REACT_APP_API_URL: 'http://localhost:5000' },
});

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  if (api.pid && api.exitCode === null && !api.signalCode) process.kill(-api.pid, 'SIGTERM');
  web.kill('SIGTERM');
}

for (const server of [api, web]) {
  server.on('exit', (code) => stop(code ?? 0));
  server.on('error', (error) => {
    console.error(error.message);
    stop(1);
  });
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => stop());
}
process.on('exit', stop);
