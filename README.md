# AI-Detective-Mystery

**AI Detective — Les Affaires Blackwood**: a first-person 3D noir murder mystery that runs in the browser. It was built during a 2-hour game jam. All game text is in French.

Edward Blackwood has been found dead in his mansion during a storm. You explore 4 rooms, collect 5 clues and question 3 suspects. Then you make a single accusation, and the game logic checks whether it is correct.

## Quick start

```bash
npm install
npm run dev        # → http://localhost:5173
```

`npm run dev` starts the game and the local AI API together (Vite middleware), so you don't need a separate server.

```bash
npm run build      # typecheck + production build in dist/
npm run preview    # serve the production build
```

## Optional local AI (Ollama)

Suspects can rephrase their answers in character, and you can ask them free-form questions, through a local [Ollama](https://ollama.com) model.

```bash
ollama pull qwen3:4b         # or another model, see below
ollama serve                 # usually already running
cp .env.example .env         # optional, to change the URL/model
```

| Variable            | Default                  |
|---------------------|--------------------------|
| `OLLAMA_URL`        | `http://localhost:11434` |
| `OLLAMA_MODEL`      | `qwen3:4b`               |
| `OLLAMA_TIMEOUT_MS` | `20000`                  |

**The game works fully without Ollama.** If Ollama is unreachable, the model is missing, the reply is invalid or the request times out, the game uses the scripted answers. The HUD then shows "Mode scripté". The Vercel deployment always runs in scripted mode, because a static site can't reach the Ollama running on your machine.

### How the AI is kept honest
- The canonical mystery (culprit, timeline, clues) lives in `src/data/mystery.ts`. The game checks the accusation with deterministic code (`isCorrectAccusation`), not with the AI.
- The server only sends Ollama the suspect's *public* facts and the answers already unlocked by evidence the player has found. Secrets are never sent.
- A guard rejects any AI reply that drops the canonical times, confesses, or talks about its rules, and uses the scripted line instead.
- `validateMystery()` checks the case: exactly 3 suspects, 1 culprit, valid clue IDs, an ordered timeline, at least 2 contradictions exposing the culprit, and every innocent suspect can be cleared by evidence.

API (dev server): `GET /api/health`, `POST /api/game/start`, `POST /api/dialogue`.

## 3D art & asset credits

Most of the mansion is modelled in code (`src/game/art/`):
- **Architecture:** wainscot panelling, mouldings, stepped Art Deco door casings, pilasters, and windows with velvet drapes (instanced).
- **Furniture:** desk, console, cabinets, bookcases, fireplace, lamps and more.
- **Generated textures:** chevron parquet, Art Deco marble, damask wallpaper and Persian-style carpets.
- **Characters:** the suspects are procedural human figures with faces, hands, period clothing and hair.

These models come from [Poly Haven](https://polyhaven.com) under **CC0** (public domain, no attribution required). They were optimized with gltf-transform and their textures reduced to 512 px:

| File (`public/models/`) | Poly Haven asset | Where it's used |
|---|---|---|
| Chandelier_02.glb | Chandelier 02 | Hall, living room, office |
| sofa_03.glb | Sofa 03 | Living room |
| ArmChair_01.glb | Arm Chair 01 | Living room (×2) |
| GreenChair_01.glb | Green Chair 01 | Office desk chair |
| ornate_mirror_01.glb | Ornate Mirror 01 | Hall, above the console |
| fancy_picture_frame_01.glb | Fancy Picture Frame 01 | Paintings |
| vintage_grandfather_clock_01.glb | Vintage Grandfather Clock 01 | Hall |

If a model fails to load, a procedural stand-in is shown instead, so the game keeps working.

## Cases (levels)

Three handcrafted cases in the same mansion. Solving one unlocks the next. Progress and best scores are saved in `localStorage`.

| # | Case | Difficulty | Clues | Clues needed to accuse |
|---|------|------------|-------|------------------------|
| 1 | La Dernière Nuit: a magnate killed during a storm | ★☆☆ | 5 | 3 |
| 2 | Le Dernier Toast: a collector poisoned at a dinner | ★★☆ | 5 | 3 |
| 3 | Le Tableau Disparu: a security chief strangled, a masterpiece swapped for a copy | ★★★ | 6 | 4 |

Each case lives in `src/data/cases/*.ts`. `validateCase()` checks every case: 3 suspects, 1 culprit exposed by at least 2 contradictions, every innocent clearable by evidence, valid clue and spot IDs, and an ordered timeline.

## Mobile

The game is playable on phones and tablets (landscape recommended):
- **Move:** a virtual joystick appears where you touch the left side of the screen.
- **Look:** swipe on the right side.
- **Act:** a large 🔎/💬 button examines or questions whatever is under the crosshair, plus buttons for the case file, ARIA, and pause.
- **Layout:** the HUD, panels and subtitles are compact on small screens.

## Playing the deployed site with your PC's AI (Tailscale Funnel)

```bash
npm run api                     # game API on 127.0.0.1:8787 (Ollama + Kokoro behind it)
tailscale funnel --bg 8787      # public HTTPS URL, e.g. https://<machine>.<tailnet>.ts.net
```
Set `VITE_API_URL` to that URL in the Vercel project, then redeploy.
- **What's exposed:** only the game routes (`/api/health`, `/api/dialogue`, `/api/tts`). They're restricted to the Vercel origins and rate-limited per visitor.
- **When your PC is off:** the site falls back to scripted mode.

## ARIA voice-over (optional Kokoro TTS)

ARIA, the detective's AI assistant, speaks the briefing, clue analyses, contradictions, objectives and the verdict. Press **H** for a hint. Every line is also shown as a subtitle.

- **With [Kokoro](https://github.com/remsky/Kokoro-FastAPI) running locally**, ARIA uses Kokoro's French voice `ff_siwis`:
  ```bash
  docker run -d --name kokoro-tts --gpus all -p 8880:8880 --restart unless-stopped ghcr.io/remsky/kokoro-fastapi-gpu:latest
  # the GPU image needs an NVIDIA driver supporting CUDA 12.6+ (driver 560 or newer)
  # without a GPU: ghcr.io/remsky/kokoro-fastapi-cpu:latest
  ```
- **Without Kokoro**, and on Vercel, ARIA uses the browser's built-in speech synthesis.
- Suspects always use distinct browser voices.
- Settings: `KOKORO_URL` (default `http://localhost:8880`), `KOKORO_VOICE` (default `ff_siwis`), `KOKORO_SPEED`.
- The game re-checks for Kokoro every 20 seconds, so you can start it while playing.
- Buttons on the title screen and in the pause menu toggle the sound, ARIA's voice, and the rain separately.

## Controls

| Key | Action |
|-----|--------|
| Click | Capture the mouse / interact |
| WASD / arrows | Move (Shift to run) |
| Mouse | Look around |
| E or left click | Examine / question the suspect you're looking at |
| H | Ask ARIA for a hint |
| I or Tab | Case file (evidence, suspects, accusation) |
| Esc | Release the mouse / pause |

## Features
- A procedural 3D mansion (React Three Fiber): hall, living room, office/library and security room. It has animated rain on the windows, lightning with thunder, a flickering fireplace, and instanced bookshelves.
- First-person controller with pointer lock, collisions and head bob.
- Raycast targeting with an amber highlight and a reusable contextual tooltip (name, description, interaction key).
- 5 clues with collection toasts, gold markers above clues not yet found, a progress counter and a minimap.
- 3 suspects modelled in low-poly. They turn to face the player.
- Topic-based questioning. Confrontation topics unlock with the matching evidence, then flag contradictions or confirm alibis.
- Objectives that update as you progress.
- Case file with an item grid and suspect status.
- Accusation screen.
- Ending screen with the verdict, the true story, the timeline, the evidence you found or missed, and a score out of 100.
- All audio is synthesized with WebAudio, so there are no asset files: rain, drone, thunder, and interaction, discovery, contradiction and dialogue sounds. There is a mute toggle, and the setting is saved in `localStorage`.
- Replay button that resets everything.

## Limitations / not done
- No mobile or touch controls. You need a keyboard and mouse.
- Progress is not saved; only the sound setting is. This was out of scope for the jam.
- Characters are static low-poly figures with no walking animation.
- The AI only works when you run the game locally with Ollama.
- Only one handcrafted case.

## Stack
React 18 · TypeScript · Vite 5 · three.js · @react-three/fiber · Zustand · Ollama (optional).
