# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Find them in this change's section of `docs/STATUS.md` and in `git log main..HEAD`. If the corrections or the checks' catches aren't recorded, ask the person rather than guess.
   - Also look for what nobody caught. Compare the change's `plan.md` with what was built, item by item, and say which stage should have noticed anything missing: Build, Test or the review.
   - For each problem found by eye, by ui-check or in the review, ask why the checks passed. A check can measure the wrong thing, or run where the app looks different from a person's Chrome, as headless Chrome once did by hiding its scrollbar.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead, and prove the check by undoing the fix and watching it fail. To tell whether it happened before, compare with the earlier reviews and harness notes in `docs/STATUS.md`. If it happened again after a rule was written for it, find the case the rule's words missed, and sharpen that rule rather than adding another.
3. Remove anything out of date. A change to how the app runs or is checked leaves these behind:
   - `docs/STATUS.md`: the opening line, "How to run Accountable", "Next", and earlier sections that say "not committed" or "left alone".
   - `docs/TECH_STACK.md`.
   - The subagents in `.claude/agents/`: compare what each one does with what `docs/specs/platform.md` says it does, such as how ui-check starts the app and signs in, and whether ui-check's rules let it reach every screen the change added.
   - Code comments that point at spec files or sections that have moved.
4. Record in this change's section of `docs/STATUS.md` what was changed in the harness and why, so the next round can see what was seen before.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
