# What to take from Vibe-Coded-Games for ARCHON

`vendor/vibe-coded-games-catalog/` is a directory of playable links and preview images, not a
bundle of the listed games' source code. Treat its descriptions as a discovery index; inspect an
individual game's source repository before considering an implementation or importing code.

## Best-fit references

| Catalog entry | Useful idea | Fit against current ARCHON |
| --- | --- | --- |
| Claude of Duty | Lean/peek, readable weapon handling and procedural weapon/audio feedback. | The strongest new mechanic to prototype. ARCHON already has ADS, recoil, weapon sway and procedural audio; leaning is the clear gap. |
| Operation Ironhold | Squad cover use and coordinated flanking. | Much of this already exists: human enemies seek cover and can flank with allies. The useful follow-up is better readable, deliberate squad coordination rather than replacing the AI. |
| Voxpolia | Tactically destructible voxel props and responsive shooting. | A small destructible-cover prototype now applies to non-metal crates: bullet/melee hits and explosions can break them, removing the collider and persisting a tombstone across chunk reloads. It deliberately stops short of destructible city geometry. |
| Null Range | Distinctive sonar/radar feedback and spatial combat cues. | Could inspire a diegetic threat-direction or sound-location UI. Keep it grounded in ARCHON's existing audio and HUD rather than adding a space-combat mode. |
| Astral War / Modern Claudefare | Bots, controller support and multiplayer presentation. | Controller support and enemy bots already fit the project; multiplayer is a separate, high-cost architecture decision, not a quick import. |

## Implemented experiment: lean/peek

A first camera-only version is now in ARCHON (`Z`/`X` by default, D-pad left/right on gamepad; keyboard bindings can be changed in Settings). The lean eases in/out, raycasts sideways and stops short of nearby geometry, does not move the physical player body, and suppresses camera roll under reduced-motion preferences. The source pointers and alignment contract remain useful for any future refinement.

Keep follow-up changes small and testable:

- Add configurable left/right lean inputs and short, smoothed camera translation/roll.
- Clamp lean against nearby geometry so the view cannot pass through walls; always return to neutral when input is blocked, the player is downed, or a vehicle is entered.
- Keep aim, muzzle, and raycast alignment consistent with the leaning camera; avoid changing actual player-body position or collision.
- Add tests for symmetric limits, obstruction clamping, cancellation/reset paths, and aiming/raycast origin.
- Use a modest angle and honor reduced-motion settings; do not make lean a required combat action.

This is an idea to implement in ARCHON, not copied game code. The listed games are links and the catalog alone cannot establish their actual implementation details.
