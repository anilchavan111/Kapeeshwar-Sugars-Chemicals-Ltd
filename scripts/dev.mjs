import { spawn } from 'node:child_process';

const processes = [
  spawn('npm', ['--workspace=backend', 'run', 'dev'], { stdio: 'inherit', shell: true }),
  spawn('npm', ['--workspace=frontend', 'run', 'dev'], { stdio: 'inherit', shell: true }),
];

const shutdown = () => {
  for (const proc of processes) {
    if (!proc.killed) proc.kill();
  }
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
