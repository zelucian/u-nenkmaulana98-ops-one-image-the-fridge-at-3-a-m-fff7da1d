# One Image: The Fridge at 3 A.M.

[![Bounty](https://make.fun/badge/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d)
[![Rank](https://make.fun/badge/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d/zelucian/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d/rank.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d)
[![Reward](https://make.fun/badge/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d/zelucian/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d/reward.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d)

## The scene

3 a.m. inside the fridge. The leftovers have called an emergency meeting
around a single candle, and there is exactly one suspect: the chocolate cake
in the middle, sweating, eyes darting sideways, pretending nobody touched it —
while a fresh scalloped bite is missing from its side and crumbs litter its
plate. A milk carton stands guard duty with a spear, brows down, pupils locked
on the cake. A pizza slice points an accusing arm with its mouth in a shocked
"O"; broccoli, a carrot, and a cheese wedge watch from the front row. Up on
the top shelf a jam jar and a bottle sleep through the whole trial, the fridge
lamp throws a cold cone of light over the scene, and the wall clock reads
exactly three. No text, no panels — one frame, one joke: the guiltiest face
in the fridge belongs to the dessert that swears it was never touched.

## How the program works

`main.ts` is a dependency-free Node program. It draws the whole scene
procedurally into a 1024×1024 RGBA pixel buffer using hand-written shape
helpers — rectangles, rounded rectangles, circles, ellipses, polygons, thick
lines, and arcs — with alpha blending for the lamp cone, candle glow, and
shadows. Every character is built from a few large, bold shapes with thick
dark outlines so the joke survives at thumbnail size; a small `eyes()` helper
offsets pupils per character to sell the acting (the milk stares at the cake,
the cake looks anywhere but at the milk).

The PNG is encoded by hand: signature, `IHDR`, a single `IDAT` compressed
with `node:zlib`'s `deflateSync`, and `IEND`, with a from-scratch CRC32 table
for the chunk checksums. The result is written to
`$MAKEFUN_OUTPUT_DIR/entry.png` (default `/output`, created recursively), and
the program self-checks that the image is exactly 1024×1024 and at most
1 MiB, throwing an error otherwise.

Run it with:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/out node --experimental-strip-types main.ts
```

## Self-judge notes (3 rounds)

**Round 1 — concepts.** Three candidates: (a) a full fridge "party" with a
dozen dancing foods — lively but no single joke, and tiny figures would die
at thumbnail size; (b) a lone pickle jar sneaking out under a spotlight —
clean, but the story is generic and the "3 a.m." part is invisible;
(c) a secret meeting/trial of leftovers around a candle, with a bitten cake
as the obvious-but-denying suspect, a milk carton on guard duty, and
accusing witnesses. Chose (c): the bite + guilty face is a concrete,
food-specific joke that reads in two seconds, and three big silhouettes
(milk, cake, pizza) carry the frame.

**Round 2 — first render fixes.** The first render had real problems: the
bite was a dark blob with tan arcs that read as a pretzel, not a bite; the
candle flame sat right on the cake's mouth like a nose; the broccoli was
completely hidden behind the pizza; pepperoni overlapped the pizza's eyes
and looked like red hair; the milk's arm floated detached from its spear;
and the candle glow/vignette left a muddy brown pool under the shelf. Fixes:
broccoli moved to peek in from the far right, candle shrunk and lowered so
the flame clears the frown, pepperoni moved clear of the face, arm thickened
onto the spear, glow and vignette toned down, lower-shelf eggs dimmed. A
second bite attempt (pale sponge circles) looked like cookies stuck to the
cake, so the bite became scallops carved into the silhouette, filled with
the wall colour behind the cake and rimmed with pale crumb arcs.

**Round 3 — thumbnail check and verdict.** Mentally downscaled, the frame
still reads: white milk guard left, brown cake center with darting eyes and
a scalloped missing chunk (enlarged once more after round 2 so the notch
survives shrinking), yellow pizza right, clock showing three, candle glow at
the bottom center. The joke — "the cake did it, and everyone knows" — lands
without any text. Remaining nits (tiny carrot/cheese in the front row, plain
lower shelf) are acceptable background dressing that doesn't compete with
the three leads. Verdict: ship it.
