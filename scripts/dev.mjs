import { spawn } from 'node:child_process';

const children = [
  spawn('npx', ['wrangler', 'dev', '--port', '8787'], { stdio: 'inherit', shell: true }),
  spawn('npx', ['vite', '--port', '5173'], { stdio: 'inherit', shell: true }),
];

const shutdown = (signal) => {
  for (const child of children) {
    if (!child.killed) child.kill(signal);
  }
  process.exit(0);
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

for (const child of children) {
  child.on('exit', (code) => {
    if (code && code !== 0) {
      shutdown('SIGTERM');
    }
  });
}
