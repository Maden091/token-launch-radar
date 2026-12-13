# Build log — Token Launch Radar

A human-readable record of how this entry was built and
rebuilt. It is not the official transcript bundle: that is
assembled by the competition kit at submit time from the
harness's own session records.

## First version

The original build wired the whole pipeline end to end:
snapshot in, pre-token filter, implied-value ranking, board,
dashboard, dossier, screenshots. It passed every submission
check and was entered, but dev judging was unkind — a win
rate of 0.397 across twelve games said the entry was being
read as weaker than it was.

## Diagnosis

The judging rules explain why. The AI judge sees only the
dossier: three screenshots plus the dashboard's source text,
capped at 64 KB. It never opens the README, the board data,
or the entrypoint. In the first version the dashboard source
contained no value model whatsoever — no formula, no
multiples table, no farm playbook, only table rendering — so
two of the judging criteria were effectively invisible. The
cover screenshot compounded it: a generic dark table with no
hierarchy, no strongest signals, no tiers, and the farm cost
and horizon hidden behind clicks.

## Second version

The fix was to move the model into the page, functionally,
not decoratively. The dashboard script now carries the same
multiples table as the entrypoint, re-derives every row's
implied value from its printed factors, and holds the
per-category farm playbooks. The detail view prints the full
equation and the recomputation check; the method panel
renders the multiples table from the very constant the code
computes with, so the printed model and the computed model
cannot drift apart.

Around that, the dashboard was redesigned as a printed field
guide — warm paper, ink, one signal colour, serif display
type, mono figures, hairline rules — with a masthead radar
plotting the strongest signals, signal bars drawn to scale,
a category value mix, tier badges, and farm effort, cost, and
horizon visible on every row without clicking. The board
gained tier, years tracked, category rank, board share, and
a checkpoint farm step keyed to each protocol's actual
seven-day move, while the formula and ranking order stayed
exactly as proven. Fresh screenshots were taken and inspected
at final size.

## Packaging repair

A resubmission was then rejected by the transcript check:
the committed repository contained the competition's own
input snapshot — over thirteen thousand lines of data — plus
generated board and dossier files, so authored source made
up under five percent of the counted lines. The repair was
to stop committing data altogether. The snapshot, the
generated outputs, and the output directory are now ignored
by version control; the grader mounts the sealed snapshot
itself and the program regenerates its outputs
deterministically. The README, dashboard page, and build log
were rewritten in the same session so the repository that
ships is the authored work, and only the authored work.

## Verification habit

Every version was checked the same way: two runs producing
byte-identical output, a grader-style run from a foreign
working directory with explicit input and output paths, the
kit's local check, and screenshots viewed at final size
before anyone called it done.
