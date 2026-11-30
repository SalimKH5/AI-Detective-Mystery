# AI-Detective-Mystery

**AI Detective — La Dernière Nuit**: a first-person 3D noir murder mystery that runs in the browser. It was built during a 2-hour game jam. All game text is in French.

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

## Controls

| Key | Action |
|-----|--------|
| Click | Capture the mouse / interact |
| WASD / arrows | Move (Shift to run) |
| Mouse | Look around |
| E or left click | Examine / question the suspect you're looking at |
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
