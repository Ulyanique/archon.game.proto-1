# Vendored browser-game prototypes

These are isolated source snapshots of selected projects from the prototype roundup. They are
kept as reference projects under `vendor/`; they are **not** wired into Archon's runtime, Vite
entry points, or dependency graph. No third-party install scripts or build commands were run
when importing them. Each project retains its original README and any license/attribution files
that were present in the source snapshot.

Snapshots are pinned to commits available by 2026-12-06. To update one, review the upstream
change and replace that project's folder deliberately; do not install its dependencies into the
root project.

| Project | Upstream | Pinned commit | Why selected |
| --- | --- | --- | --- |
| Ponlai | <https://github.com/HuberyLL/ponlai> | `cf8a861aea859c73f24b069f5a78c1c99c6fe36d` | Three.js/WebGPU/TSL render pipeline, visual validation and performance tooling. |
| Codevember 2026 | <https://github.com/mrdoob/codevember-2026> | `6c8166d0ecca815413b4aeb857cd03fd7ec90fe0` | Compact set of interactive graphics experiments and scene implementations. |
| WebGPU Compute Exploration | <https://github.com/scttfrdmn/webgpu-compute-exploration> | `87bce492a438ba0d9af1011b0d29c2d54a5a12fa` | Standalone WGSL/WebGPU compute demos and browser capability handling. |
| threejs-tactics-game | <https://github.com/chongdashu/threejs-tactics-game> | `f2cdcfba7554cdd4ec3e9fa251fca7376e496a66` | A playable Three.js tactics implementation and its browser-testing materials. |
| Vibe-Coded-Games catalog | <https://github.com/delightc123/Vibe-Coded-Games> | `31a02f5b41fde83a4ac97ce32839b4c78e9fcd76` | Curated discovery index and preview images; it does not contain source for the games it links to. ARCHON-specific takeaways are in [`ARCHON-TAKEAWAYS.md`](ARCHON-TAKEAWAYS.md). |

To run a project, first read its local README and inspect its package scripts and asset
requirements. These projects have separate dependencies and may require different browser
capabilities. Keep their packages and generated output within their own directory; the root
Archon build intentionally ignores these snapshots.

The roundup contains other names with no clearly matching public source, multiple unrelated
same-name repositories, or source collections too large to vendor wholesale. Those were not
silently substituted with lookalikes. This directory currently contains the best compact,
verifiable matches selected for rendering, compute, scene craft, and gameplay architecture.
