import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

const [command, ...args] = process.argv.slice(2);
if (!command) {
  throw new Error('Pass a Next.js command, such as dev, build, or start.');
}

const child = spawn(
  process.execPath,
  [resolve('node_modules/next/dist/bin/next'), command, ...args],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_PATH: resolve('node_modules'),
    },
  },
);

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
  } else {
    process.exitCode = code ?? 1;
  }
});
