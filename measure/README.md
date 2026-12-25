# What a part of the picture costs the graphics chip of a phone (25 Dec 2026)

1. `git worktree add /tmp/cut e00bab34 && cd /tmp/cut && git apply cut.patch`, `npm ci`, `node tools/pieces.mjs`, `npx next dev -H localhost -p 5190`.
2. `node bench.cjs http://localhost:5190 "" s p l b g e splbgwe` (`CHANNEL=chrome` takes the installed Chrome, `SHOW=1` shows it). Milliseconds of a whole picture, median and mean, by day and at night.
   Letters: s signs, p balconies, w wires (their soft fading), l second light map, b boxes for far cars and posts, g dots of light, e fading of trees.
3. Before PR 133: the same script against a worktree of 794dcf71, with "" only.

Only a real Apple chip tells anything: in the cloud all of them cost the same.
