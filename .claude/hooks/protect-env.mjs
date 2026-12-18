// PreToolUse hook: blocks any change to a .env file, since it holds the app's secrets.
// Covers .env and .env.* in any folder, as .gitignore does, but not .env.example.
// A file tool is checked by its path. A shell command can't be parsed reliably enough to tell a
// read from a write, so any command that names a .env file is blocked.

import { readFileSync } from 'node:fs';
import { win32 } from 'node:path';

const FILE_TOOLS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'];
const SHELL_TOOLS = ['Bash', 'PowerShell'];

// win32.basename splits on both / and \, so it works for every platform's paths.
function isEnvFile(path) {
  const name = win32.basename(path).toLowerCase();
  return name !== '.env.example' && (name === '.env' || name.startsWith('.env.'));
}

// A .env file name standing alone in a command: not .venv, .envrc, process.env or .env.example.
const ENV_FILE_IN_COMMAND =
  /(^|[\s"'`=/\\<>|;&(:])\.env(\.(?!example\b)[\w.-]+)?(?=$|[\s"'`<>|;&)])/i;

function blockReason({ tool_name: tool, tool_input: input = {} }) {
  if (FILE_TOOLS.includes(tool)) {
    const path = input.file_path ?? input.notebook_path ?? '';
    if (isEnvFile(path))
      return `${path} is a .env file, which holds secrets. Claude may not edit it.`;
  }
  if (SHELL_TOOLS.includes(tool) && ENV_FILE_IN_COMMAND.test(input.command ?? '')) {
    return 'This command names a .env file, which holds secrets. Claude may not change it, and the hook blocks every shell command that names it.';
  }
  return null;
}

const reason = blockReason(JSON.parse(readFileSync(0, 'utf8')));
if (reason) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `${reason} Ask the user to make the change.`,
      },
    }),
  );
}
