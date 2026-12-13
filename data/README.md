# data/ — dev snapshot

- `snapshot.json` — the competition kit's dev copy of the sealed snapshot
  (DefiLlama `GET https://api.llama.fi/protocols`, fetched 2026-11-14;
  758 protocols at or above $5M TVL, 40 on the watchlist). It lets the
  entry run and be checked locally: `node main.ts` reads it when no
  `--input` / `/input/snapshot.json` is present.
- The grader mounts the sealed snapshot at `/input/snapshot.json` and reads
  the same bytes; `main.ts` prefers that whenever it exists.
