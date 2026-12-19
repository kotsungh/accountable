# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what the spec and its own `docs/changes/<branch name>/plan.md` say, with nothing missing and nothing extra. The spec is `docs/spec.md`, the summary with its index, and the area files in `docs/specs/`. Read the summary, then the area files of every area the change touches.
  - Go through `plan.md` item by item. Flag every file under "Files that change", every test under "Proof" and every phase that's missing, unless `docs/STATUS.md` records it as not done with the person's agreement. This covers the harness too: subagents in `.claude/agents/`, hooks, scripts and `docs/TECH_STACK.md`, whenever the spec or the plan says they change.
  - Flag any code that the spec doesn't describe: the area file it belongs in must be updated in the same change, or the code removed.
  - Flag any spec file the change affects but didn't update: an area file of an area the change touches that still describes the old behavior, or `docs/spec.md` when the change alters its summary (what's in the product, what isn't yet, what it always does) or adds an area without a file and a line in the index.
  - Check the change against every constraint in its own `intent.md`. Flag any change to existing behavior that the intent rules out, or that the spec doesn't record, even when `docs/STATUS.md` mentions it.
- **Follows STANDARDS.md:** the change's code and tests follow every guideline in `docs/STANDARDS.md`.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md. That includes a planned part missing without the person's agreement, and a change with no section in `docs/STATUS.md`, or one that doesn't say what the checks caught and what the person corrected.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
