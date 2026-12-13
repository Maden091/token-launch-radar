# data/ — local snapshot goes here, and stays here

This directory intentionally ships without the snapshot itself.

In the grader, the sealed snapshot is mounted at
`/input/snapshot.json` and `main.ts` reads it from there. For
local development, place a dev copy at `data/snapshot.json`
(the kit's copy of the same DefiLlama protocol list) and the
entrypoint will pick it up when no `--input` argument and no
`$MAKEFUN_INPUT_DIR` are given.

The file is listed in `.gitignore` on purpose: it is the
competition's input data, not authored source, and committing
thirteen thousand lines of it would bury the actual program.
Generated outputs (`board.json`, `dossier.json`, `out/`) are
ignored for the same reason — the program rebuilds them
byte-identically on every run.
