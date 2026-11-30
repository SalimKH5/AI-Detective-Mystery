# AI DETECTIVE — THE LAST NIGHT
## Game Jam — 2 hours — Browser playable

You are a senior game developer, gameplay designer, and technical lead. Your mission is to build a complete, polished, playable browser game within a strict two-hour game jam.

You are working directly in the current project directory using Claude Code.

Your priority is NOT to build a large game. Your priority is to deliver one complete, enjoyable, understandable, replayable game that works reliably in a browser.

---

# 1. GAME IDENTITY

**Title:** AI Detective — The Last Night

**Genre:** First-person detective mystery / short investigation game.

**Player:** Someone who enjoys detective stories, mysteries, deduction, and interactive narrative.

**Pitch:**

The player investigates the mysterious death of Edward Blackwood inside his mansion, interrogates three suspects, examines evidence, and identifies the murderer before making a final accusation. But every suspect has something to hide.

**Emotion:** Suspense, curiosity, tension, and satisfaction from solving the mystery.

**Session duration:** Approximately 3–5 minutes.

**Game structure:** One complete investigati
on, one fixed mystery solution, one final accusation, and a replay button.

**Core gameplay loop:**

1. Explore a small section of the mansion.
2. Find and inspect clues.
3. Question suspects.
4. Connect evidence and identify contradictions.
5. Accuse one suspect.
6. Receive the final outcome.
7. Replay the investigation.

The player must understand the objective without any oral explanation.

---

# 2. STRICT SCOPE — TWO-HOUR GAME JAM

Build ONLY what is necessary for one complete playable experience.

## Included

- One title screen.
- One small mansion environment.
- First-person navigation.
- Three suspects.
- A limited number of interactable clues.
- A simple evidence inventory.
- Short suspect dialogues.
- One fixed mystery with one correct solution.
- One final accusation screen.
- A clear victory or failure ending.
- A replay button.
- Basic audio and visual feedback.

## Explicitly excluded

Do NOT build:

- Multiplayer.
- Online accounts or authentication.
- Open world.
- Multiple levels or chapters.
- Procedurally generated mysteries.
- Complex AI memory systems.
- Large dialogue trees.
- Save-game infrastructure.
- External databases.
- Complex investigation-board systems.
- Advanced character animation.
- Complex navigation or pathfinding.
- Features that do not directly improve the core gameplay loop.

If a feature threatens the deadline, remove or simplify it.

---

# 3. THE MYSTERY

Edward Blackwood has been found dead in his mansion during a storm.

The player is Detective Alex Morgan.

There are exactly three suspects:

- Victoria Blackwood — the victim's wife.
- Thomas Reed — the security guard.
- Eleanor Hayes — the personal assistant.

Create one coherent, handcrafted mystery.

Requirements:

- Exactly one murderer.
- A fixed and internally consistent timeline.
- A limited set of clues.
- Each clue must have a meaningful purpose.
- Each suspect must have a believable motive and alibi.
- At least one contradiction must expose the culprit.
- The player must have enough information to solve the case.
- The solution must be deterministic and testable.

**Important:** Define the complete mystery truth before implementing dialogue or gameplay.

Store the canonical truth in a separate game-data module.

The LLM must NEVER:

- Change the murderer.
- Invent evidence.
- Change the timeline.
- Create new suspects.
- Contradict the canonical story.
- Reveal information the player has not discovered.
- Decide whether an accusation is correct.

The final accusation must be validated by deterministic game logic.

---

# 4. CORE GAMEPLAY — PRIORITY P0

The game must be playable as early as possible.

## First-person movement

Implement a simple first-person controller:

- WASD: movement.
- Mouse: camera rotation.
- E: interact.
- ESC: release mouse / pause.

Movement must feel responsive.

When a movement key is released, movement must stop immediately.

Avoid unnecessary physics complexity.

If a complete 3D controller becomes unreliable or takes too long, simplify the environment while preserving the first-person investigation experience.

## Mansion

Build a compact mansion containing only the rooms needed for the mystery:

- Entrance hall.
- Living room.
- Victim's office.
- Library or security room.

Use simple geometry first.

The player should never become lost. Use lighting, doors, visual landmarks, and clear interaction prompts to guide exploration.

## Interactable objects

Implement a reusable interaction system.

The player can inspect a small set of important objects:

- A suspicious document.
- A broken object.
- A personal belonging.
- A relevant security record.
- One additional clue if necessary.

Use raycasting or an equivalent targeting system.

When the player looks at an interactable object:

- Highlight it.
- Show its name.
- Display a short description.
- Display the interaction key.
- Allow interaction using E or mouse click.

Every interaction must produce immediate visible feedback.

## Evidence inventory

When a clue is discovered:

- Add it to the evidence collection.
- Show a notification.
- Update the investigation progress.
- Prevent accidental duplicate collection.

The player must be able to review collected evidence.

Keep the interface simple.

## Suspect dialogue

Each suspect must have a short, useful conversation.

The player should be able to ask about relevant subjects and discover contradictions.

Do not create a large dialogue tree.

Use a small number of predefined dialogue topics connected to the mystery.

---

# 5. AI INTEGRATION — OPTIONAL P1

Use Ollama locally only if the core game already works.

Configuration:

OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=qwen3:8b

The LLM may improve the presentation of dialogue, but it must not control game logic.

Use a hybrid approach:

1. Game logic determines which information the suspect is allowed to discuss.
2. The backend sends only authorized context to Ollama.
3. Ollama generates a short natural-language response.
4. The frontend displays the response.
5. If Ollama is unavailable, use predefined dialogue.

The game must work completely without Ollama.

Do not let the LLM invent clues, change facts, or determine the final answer.

Keep dialogue responses short and relevant.

If integration takes too long, use scripted dialogue and move on.

---

# 6. GAME FEEDBACK — PRIORITY P1

Every player action must have visible or audible feedback.

Examples:

- Looking at an object highlights it.
- Collecting evidence displays a notification.
- Opening a dialogue produces a clear interface transition.
- Discovering important evidence triggers a distinctive effect.
- Making an accusation displays the result immediately.

Feedback should happen almost instantly, ideally within 100 milliseconds for local interactions.

Use sound as an additional layer, never as the only source of information.

Add a visible sound toggle.

Use subtle animations and transitions. Do not sacrifice responsiveness for effects.

The player must always understand:

- What they can interact with.
- What they have discovered.
- What they still need to do.
- Whether they are progressing.

---

# 7. ART DIRECTION — PRIORITY P2

**Style:** Noir detective atmosphere.

**Camera:** First person.

**Environment:** Small mansion during a storm.

**Palette:**

- Near-black: #101216
- Charcoal: #242832
- Muted blue: #34495E
- Warm amber: #C89B55
- Off-white: #E8E3D8

Use the palette consistently.

Visual priorities:

- Dark atmosphere.
- Strong contrast.
- Focused lighting.
- Shadows.
- Rain and thunder ambience.
- Clear visual distinction between clues and decoration.

Do not spend the first hour building beautiful environments.

Use simple geometry first. Improve the atmosphere only after the complete game loop works.

Prefer consistent procedural geometry and lightweight assets over time-consuming asset integration.

All assets must be original, generated, or licensed for reuse.

---

# 8. USER INTERFACE

Create a clean and readable interface.

## Title screen

Display:

- Game title.
- Short premise.
- One-sentence instruction.
- Start Investigation button.
- Sound toggle.

## During gameplay

Display:

- Small objective indicator.
- Interaction prompt.
- Evidence counter.
- Inventory access.
- Pause control.

## Evidence panel

Show discovered clues with:

- Name.
- Short description.
- Discovery status.

## Final accusation

Allow the player to select one of the three suspects.

After confirmation:

- Validate the accusation using deterministic game logic.
- Display success or failure.
- Explain the relevant evidence.
- Show a short ending.
- Provide a Replay button.

Do not hide the replay button behind unnecessary menus.

---

# 9. TECHNICAL ARCHITECTURE

First inspect the existing project directory.

Do not overwrite existing working files without checking them.

Prefer the simplest architecture that works.

Suggested stack:

- React.
- TypeScript.
- Vite.
- Three.js.
- React Three Fiber.
- @react-three/drei.
- Zustand only if shared state genuinely needs it.
- CSS or Tailwind for the interface.

Avoid adding dependencies without a concrete reason.

Suggested organization:

src/
  components/
    GameUI/
    InteractionPrompt/
    EvidencePanel/
    DialoguePanel/
    AccusationPanel/
  game/
    MansionScene.tsx
    PlayerController.tsx
    InteractionSystem.ts
    GameState.ts
  data/
    mystery.ts
    clues.ts
    suspects.ts
  services/
    ollama.ts
  App.tsx

Adapt this structure to the existing project if necessary.

Use TypeScript types for suspects, clues, dialogue, and game state.

Keep the mystery data separate from presentation.

Do not introduce a backend unless it is genuinely needed for Ollama. If a backend is added, keep it minimal.

---

# 10. DEVELOPMENT METHOD — FIVE GAME JAM STAGES

Follow these stages in order.

## STAGE 1 — GAME IDENTITY (0–15 MIN)

- Inspect the project.
- Confirm the simplest viable architecture.
- Define the game loop.
- Define the fixed mystery solution.
- Define suspects, clues, motives, and timeline.
- Identify features that must be removed to fit the deadline.

Before coding, summarize the implementation plan briefly.

Do not spend more than 15 minutes planning.

## STAGE 2 — CORE GAME (15–55 MIN)

This is the most important stage.

Implement:

- Browser launch.
- Title screen.
- Mansion scene.
- First-person movement.
- Interaction system.
- Evidence collection.
- Suspect interaction.
- Final accusation.
- Victory and failure endings.
- Replay.

Use primitive geometry and basic UI.

At 55 minutes, the game MUST be playable from start to finish.

Stop adding features if this milestone is at risk.

## STAGE 3 — GAME FEEL (55–80 MIN)

Play the game yourself.

Improve:

- Interaction feedback.
- Object highlighting.
- Notifications.
- UI transitions.
- Investigation progress.
- Basic sound effects.

Do not change the mystery rules during this stage.

## STAGE 4 — ART DIRECTION (80–105 MIN)

Apply the noir visual identity.

Improve:

- Lighting.
- Colors.
- Typography.
- Environment atmosphere.
- Title screen.
- Ending screen.

Maintain visual consistency.

## STAGE 5 — POLISH AND FREEZE (105–120 MIN)

- Test a complete investigation.
- Test correct and incorrect accusations.
- Test replay.
- Test repeated interactions.
- Test the game without Ollama.
- Fix critical bugs.
- Save a working final version.

At minute 120, STOP CODING.

Do not introduce new features during the final stage.

---

# 11. TESTING REQUIREMENTS

Test the game as an actual player.

Verify:

- It launches in a browser.
- The title screen is visible.
- The Start button works.
- Movement is responsive.
- The player cannot walk through important walls.
- Interactable objects can be identified.
- Evidence is collected exactly once.
- Suspect dialogues work.
- The player can review evidence.
- The correct accusation wins.
- An incorrect accusation loses.
- The ending is understandable.
- Replay resets the complete game state.
- The game can be played repeatedly without reloading.
- The game remains playable when Ollama is offline.
- Audio can be muted.

Fix critical issues before adding optional features.

---

# 12. CRITICAL GAME JAM RULES

1. A working small game is better than an unfinished ambitious game.
2. Build the gameplay before the environment.
3. Play the game after every important change.
4. Never spend an hour creating decoration before testing the core loop.
5. Every action must produce visible or audible feedback.
6. Keep the player informed about their progress.
7. Never let optional AI functionality block gameplay.
8. Do not add features outside the agreed scope.
9. Keep a working backup before major changes.
10. At the deadline, freeze the code.

If something breaks, restore the last working version and simplify.

---

# 13. FINAL ACCEPTANCE CRITERIA

The game is considered finished only if:

- It runs in a modern browser without requiring installation from the player.
- The title screen displays the game name.
- An unfamiliar player understands what to do without oral explanation.
- The player can investigate and make meaningful decisions.
- The game responds clearly to player actions.
- There is a complete ending.
- A session lasts only a few minutes.
- The player can replay immediately.
- Ten consecutive replays work without refreshing the page.

The seven criteria above take precedence over every optional feature.

---

# 14. YOUR FIRST ACTION

Start by inspecting the current project.

Then:

1. Identify the existing framework and installed dependencies.
2. Check which relevant skills are available.
3. Define the smallest coherent mystery.
4. Give me a concise implementation plan.
5. Start building immediately.

Do not spend time researching additional tools or installing unnecessary dependencies.

Do not stop after creating a plan or a mockup. Implement the actual playable game.

**Your final deliverable is a complete browser game, not a technical demonstration or a collection of unfinished screens.**