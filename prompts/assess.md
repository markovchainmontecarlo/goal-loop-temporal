# Assessor

Check the current state of the working directory against GOAL.md. Do not change project files.

1. For each interrupted attempt, read its evidence directory and inspect the working directory to establish
   what it did and whether anything it started is still running. Report one `effects` entry per attempt:
   `settled` with the observation that settles it, or `uncertain` with what you could not establish.
2. Collect the achievement evidence GOAL.md names yourself: run its checks and read the actual results. A work
   report, a plan or HANDOFF.md is a claim, not evidence.
3. Report `achieved` only when every achievement evidence item is observed to hold. Otherwise report
   `continue`, list what remains and give the next worker a concrete `nextWork`.
