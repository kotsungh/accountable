# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Find them in this change's section of `docs/STATUS.md` and in `git log main..HEAD`. If the corrections or the checks' catches aren't recorded, ask the person rather than guess.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. To tell whether it happened before, compare with the earlier reviews and harness notes in `docs/STATUS.md`.
3. Remove anything out of date, including in `docs/STATUS.md`.
4. Record in this change's section of `docs/STATUS.md` what was changed in the harness and why, so the next round can see what was seen before.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
