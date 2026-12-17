# 黄昏 · 弹珠音板

Three.js + Web Audio recreation of the marble-music effect: a glass marble falls down a wall, and each pastel bar it strikes plays one note of 《黄昏》 and then fades to a dark plate.

```sh
bun install
bun run dev      # http://localhost:5173
bun run build    # typecheck + production build
```

- Space pauses / resumes, R restarts.
- `?preview=SECONDS` renders a silent still frame at that time.

## How it works

- `src/score.ts` — the 简谱 as text (`6,` low octave, `_` eighth, `=` sixteenth, `-` hold, `~` tie/slur) plus lyrics; bars and syllable counts are validated.
- `src/path.ts` — solves a ballistic arc between consecutive note times and derives each bar's angle from the bounce (`normal ∝ vOut − vIn`), so every impact lands exactly on its note.
- `src/audio.ts` — glass-bar synth (inharmonic partials, click transient, generated reverb); the `AudioContext` clock drives the visuals, so pause = `suspend()`.
- `src/stage.ts`, `pads.ts`, `ball.ts`, `decor.ts`, `lyrics.ts` — scene, bars, marble, decorations, floating lyrics.
