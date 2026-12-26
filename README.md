# Vespucci Labs

A 3D FNAF-style containment horror game. You are Milo Hunter, 23, on a one-week contract as night operator at Vespucci Labs. Seven nights, six optional overtime shifts, and four endings. Amos Crawford is on the phone for Night 1 only. Later nights open with a call from Sasha or a tape from the last operator. Story canon is in `LORE.md`. How the nights play is in `GAME_DESIGN.md`.

The beta runs the full week: menu → rainy walk-up → Nights 1–7 (12 AM–6 AM, about six minutes each). Each night adds a resident, and earlier residents stay active. A saved week can be continued from the title.

## Running

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm test           # simulation, overtime rules, director and 3D model tests
npm run build      # typecheck + production build into dist/
```

## Deploying on Vercel

Production deploys from `main`. Connect this repo in Vercel with the root directory and the production branch set to `main`. `vercel.json` tells Vercel to install with `npm ci`, build with `npm run build` (typecheck, then Vite), and publish `dist/`. Node 26 is pinned in `package.json` and `.node-version`.

The site is a single page at the domain root. Hashed files under `/assets/` are cached for a year. `base` in `vite.config.ts` stays `./`, so the same build also works for the GitHub Pages workflow.

The whole game is drawn in 3D with [Three.js](https://threejs.org), so it needs a browser with WebGL 2. Every model and texture is built in code; there are no art files. All audio is synthesized at runtime with WebAudio; no audio files are needed.

## Controls

| Input | Action |
| --- | --- |
| Mouse | Look around the office |
| E / click the phone | Answer Amos |
| Space / click the monitor | Raise or lower the terminal |
| 1–4 | Cameras · Seal · Comms · Log |
| S | Toggle the airlock seal (terminal raised) |
| Hold F / hold the button | Maintain the GPT link on Comms |
| Side button / Q | Turn around to Fuse A and Fuse B, or turn back to the desk |
| Hold Space / Esc | Skip the cutscene |

Overtime rooms have their own controls:

| Shift | Controls |
| --- | --- |
| OT1 Disposal | Hold the clipboard or Space to read. Let go when GPT moves. |
| OT2 Piano | Hold the mouse and rub the dust. Move the pointer to the right to look at Muse. |
| OT3 Sound test | S to shock when Nemotron moves. L to log a quiet check. |
| OT4 Anomalies | Click a monitor, or 1–4, to pick the one that isn't the office. |
| OT5 Grok's game | Space to hit in the gold band. F to flash the doorway. |

## How a night works

- GPT opens a contact window on Comms. Hold the link for 6 seconds inside the window to push it back one room.
- Later nights add Gemini (mark the real figure), Claude (a choice on Comms), Grok (open the dead camera), Muse and Nemotron (watch their cameras to send them back), and Inkling (ignore the forged prompt). Mercury appears only if you confront Amos on Night 7.
- Every missed pressure moves that resident one room closer: cell → spine → airlock → office.
- A shut seal blocks every resident in the airlock. The seal heats while shut. At 100% it forces itself open and can't relock until it cools below 40%.
- One fuse is seated and drains. The other recharges. At 0% the station blacks out until you seat the spare.
- After Nights 1–6 you can work overtime for extra pay. Skipping one ends the overtime streak and locks the Diffusion and Arsonist endings.
- Surviving Night 7 offers the dawn choice. The full rules are in `GAME_DESIGN.md`.

## Debug parameters

- `?start=title|cutscene|night` jumps straight to a scene.
- `?speed=N` runs game time N× faster (max 60).
- `?debug` exposes `window.__game` and `window.__night.debugState`.
- `?quality=N` sets the render resolution, from 0.2 to 1.
- `?intro=2` plays that night's opening scene. `?ot=1` opens an overtime room.
