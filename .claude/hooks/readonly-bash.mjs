// PreToolUse hook for the reviewer subagent (.claude/agents/reviewer.md): lets through only shell
// commands that read. Each part of a command, split at && || ; | and new lines, must start with a
// command on the read-only list, and git only with a subcommand that reads. Anything else is denied,
// and so is anything the hook can't read with confidence: a redirect into a file, a command inside
// another one, or an option that writes a file or runs a program. A quoted | or ; splits the
// command too, which can only deny more, never less.

import { readFileSync } from 'node:fs';

const READ_ONLY = new Set([
  'cat',
  'cd',
  'cut',
  'diff',
  'echo',
  'find',
  'git',
  'grep',
  'head',
  'ls',
  'pwd',
  'rg',
  'sort',
  'tail',
  'tr',
  'wc',
]);

const GIT_READ_ONLY = new Set([
  'blame',
  'cat-file',
  'describe',
  'diff',
  'grep',
  'log',
  'ls-files',
  'ls-tree',
  'merge-base',
  'name-rev',
  'rev-list',
  'rev-parse',
  'shortlog',
  'show',
  'status',
]);

// git branch with only these lists branches. With a name, it would make one.
const GIT_BRANCH_LISTING = new Set([
  '--show-current',
  '-a',
  '--all',
  '-r',
  '--remotes',
  '-v',
  '-vv',
  '--list',
]);

// Options that write a file or run another program: git diff --output, git grep -O,
// git diff --ext-diff, rg --pre, find -delete, -exec, -ok, -fprint and -fls.
const UNSAFE_OPTION =
  /^(--output|--ext-diff$|-O|--open-files-in-pager|--pre(=|$)|-delete$|-exec|-ok|-fprint|-fls$)/;

// Redirects that write nowhere, removed before looking for a > that writes a file.
const HARMLESS_REDIRECTS = /\s*(2>&1|[12]?>\s*\/dev\/null)/g;
const RUNS_INNER_COMMAND = /`|\$\(|[<>]\(/;
const SEPARATORS = /&&|\|\||[;|\n]/;

function unquote(token) {
  return token.replace(/^["']|["']$/g, '');
}

function gitProblem(args) {
  let i = 0;
  while (args[i] === '--no-pager' || args[i] === '-C') i += args[i] === '-C' ? 2 : 1;
  const [sub, ...rest] = args.slice(i);
  if (sub === 'branch') {
    return rest.every((arg) => GIT_BRANCH_LISTING.has(arg))
      ? null
      : 'git branch may only list branches here.';
  }
  return GIT_READ_ONLY.has(sub) ? null : `git ${sub ?? ''} isn't a git command that only reads.`;
}

function partProblem(part) {
  const [name, ...args] = part.trim().split(/\s+/).filter(Boolean).map(unquote);
  if (name === undefined) return null;
  if (!READ_ONLY.has(name)) return `${name} isn't on the read-only list.`;
  const unsafe = args.find(
    (arg) => UNSAFE_OPTION.test(arg) || (name === 'sort' && /^-o/.test(arg)),
  );
  if (unsafe) return `${name} ${unsafe} can write a file or run a program.`;
  return name === 'git' ? gitProblem(args) : null;
}

function blockReason({ tool_name: tool, tool_input: input = {} }) {
  if (tool !== 'Bash') return null;
  const command = (input.command ?? '').replace(HARMLESS_REDIRECTS, ' ');
  if (RUNS_INNER_COMMAND.test(command)) return 'This command runs another command inside it.';
  if (command.includes('>')) return 'This command writes to a file.';
  for (const part of command.split(SEPARATORS)) {
    const problem = partProblem(part);
    if (problem) return problem;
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
        permissionDecisionReason: `${reason} The reviewer only reads: use Read, Grep and Glob, or a git command that only reads, such as git diff, git log or git show.`,
      },
    }),
  );
}
