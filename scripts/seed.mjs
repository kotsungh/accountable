// `npm run seed`: reads .env, then resets the database to the sample data in this terminal, so
// it can ask first. Any arguments, such as --yes, go to backend/seed.py.

import { spawnSync } from 'node:child_process';
import { loadEnvFile, root } from './env.mjs';

loadEnvFile();
const args = process.argv.slice(2).join(' ');
const result = spawnSync(`uv run python -m backend.seed ${args}`, {
  cwd: root,
  stdio: 'inherit',
  shell: true,
});
process.exit(result.status ?? 1);
