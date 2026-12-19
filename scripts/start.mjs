// `npm start`: runs Accountable the way Render does. The backend alone serves the built frontend
// and the API from one address, and brings the database up to date with the migrations as it
// starts. It reads .env, so on this computer it signs in against Supabase, as on Render.
// Run `npm run build` first. Uses only Node's built-in modules.

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadEnvFile, root } from './env.mjs';

function say(message) {
  console.log(`[accountable] ${message}`);
}

loadEnvFile();
const env = { ...process.env };
delete env.ACCOUNTABLE_TEST_SIGN_IN;

if (!existsSync(join(root, 'frontend', 'dist', 'index.html'))) {
  say("The frontend isn't built. Run npm run build first.");
  process.exit(1);
}

// Render gives the port in PORT, and the service must listen on every address there.
const onRender = Boolean(env.RENDER);
const host = onRender ? '0.0.0.0' : '127.0.0.1';
const port = Number(env.PORT ?? env.ACCOUNTABLE_API_PORT ?? 8000);

say(`Starting Accountable at http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
// --no-sync: run with the packages installed, without changing them first.
const backend = spawn(
  `uv run --no-sync uvicorn backend.main:app --host ${host} --port ${port} --proxy-headers`,
  { cwd: root, env, stdio: 'inherit', shell: true },
);
backend.on('exit', (code) => process.exit(code ?? 1));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => backend.kill(signal));
