#!/usr/bin/env node
/**
 * Cross-platform production launcher for the Next.js standalone build.
 *
 * `output: "standalone"` does not copy `.next/static` or `public`, so this script
 * mirrors them into `.next/standalone`, loads local env files, then starts
 * `node .next/standalone/server.js`.
 *
 * Usage: npm run build && npm run start:prod   (PORT / HOSTNAME are honoured)
 */
import { spawn } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const standaloneDir = path.join(root, '.next', 'standalone');
const serverEntry = path.join(standaloneDir, 'server.js');

if (!existsSync(serverEntry)) {
  console.error(
    `[start:prod] Missing ${path.relative(root, serverEntry)}. Run "npm run build" first.`
  );
  process.exit(1);
}

function mirror(from, to) {
  if (!existsSync(from)) return;
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}

mirror(path.join(root, '.next', 'static'), path.join(standaloneDir, '.next', 'static'));
mirror(path.join(root, 'public'), path.join(standaloneDir, 'public'));

// Standalone server.js does not read .env files; mirror `next start` behaviour.
for (const file of ['.env.production.local', '.env.local', '.env.production', '.env']) {
  const envPath = path.join(root, file);
  if (existsSync(envPath)) dotenv.config({ path: envPath, quiet: true });
}

const child = spawn(process.execPath, [serverEntry], {
  cwd: standaloneDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'production',
    PORT: process.env.PORT ?? '3000',
    HOSTNAME: process.env.HOSTNAME_BIND ?? process.env.HOST ?? '0.0.0.0',
  },
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}
child.on('exit', (code) => process.exit(code ?? 0));
