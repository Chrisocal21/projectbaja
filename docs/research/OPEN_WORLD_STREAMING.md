# Project: Baja — Open World Streaming Reference

**For:** Claude Code in VS Code
**Date:** 2026-12-04 (Chris, saved to the repo Dec 5)

This is reference material, not a task list. Use it whenever world loading, draw distance, or frame rate comes up in Baja. Fit it to what's already in the repo. Don't restructure working systems to match this doc without flagging it first.

Where Baja stands against this doc, and the measured work: [PERFORMANCE_WORK.md](../PERFORMANCE_WORK.md), section "Streaming focus (Dec 5)".

---

## The Core Idea

No open world game keeps the whole map loaded. The world is cut into chunks, and each object has several versions, from detailed to crude. What's loaded and which version is drawn depends on three things: how far away it is, how big it looks on screen, and how fast the player is moving. Frame rate stays steady because the engine works to fixed budgets (memory, draw calls, triangles, objects in the world) rather than trying to draw everything.

---

## How RAGE Does It (GTA V, RDR2)

**Map sectors.** The world is a grid of sectors. A background thread loads sectors in a ring around the player and unloads sectors outside the ring.

**A chain of detail levels per object.**
- **HD:** the full model with props and decals. Loaded close up, roughly 100 to 200 m.
- **LOD:** a simpler version of the same object. Roughly 200 m to 1 km.
- **SLOD** (super LOD): whole blocks, then whole districts, merged into one mesh each with a single baked texture. Roughly 1 km out to the edge of the map.

The "painted background" look is this SLOD layer. It's real 3D geometry, just extremely cheap, and the baked lighting makes it read as painted.

**Swap distance depends on size.** Each object has its own swap distance. Big things keep their detail far out, and small things drop it early.

**Parent and child swapping.** The merged parent stays visible until all of its detailed children have finished loading, then it hides. The result is some pop-in but never a hole.

**Speed-aware streaming.** The faster the player moves, the farther ahead the engine loads along the direction of travel. If loading falls behind, it holds the crude versions longer. That's the blurry-city effect when flying fast in GTA V.

**Distant lights.** Far-off city lights at night are a separate cheap system of glowing points, not real lights.

**Population ring.** Pedestrians and traffic spawn out of the camera's view, roughly 50 to 150 m out, and are removed behind the player. A hard density cap applies.

**Hiding the edges.** Haze, fog, and atmosphere fade distant geometry into the sky color, so the crude versions are never seen clearly.

---

## How Other Engines Do It

- **Unreal 5 World Partition:** a grid of cells that load within a set range of the player. Far cells are replaced by auto-generated merged meshes (HLODs). Nanite handles triangle detail for each object.
- **Unity:** no built-in system. Developers combine additive scenes or Addressables, LOD Groups, terrain billboard distance, impostor tools, and a floating origin.
- **Ubisoft, Decima, Bethesda:** the same pattern of cells, a load ring, merged meshes for distant regions, impostors for distant trees, fog at the edge, and a population ring.

---

## The Rules Everyone Follows

1. Load by sectors, in a ring around the player, without blocking the main thread.
2. Give each object two to four detail levels, plus a merged level for whole regions far out.
3. Base each object's swap distance on its size.
4. Look ahead more when the player moves faster.
5. Remove the parent only once its children are loaded, so there are never holes.
6. Spawn NPCs out of the camera's view and remove them behind the player.
7. Work to fixed budgets and let quality drop, not frame rate.
8. Hide the far edge with fog, haze, and terrain.
9. Re-center the world on the player once they're far from the origin.

All distances are approximate, from modding and breakdown material, not official numbers. Treat them as tuning starting points.

---

## How This Applies to Baja

### Why Baja Is a Hard Case
- **Desert means long sightlines.** Open, flat terrain shows everything, so fog, haze, and the shape of the terrain matter more than they would in a city.
- **Vehicles are fast.** Trophy trucks need loading that looks ahead along the direction of travel.
- **Physics is sensitive to float precision.** Suspension and wheel contact can jitter a few km from the origin.

### Three.js / R3F Equivalents

| Engine concept | Baja equivalent |
|---|---|
| Map sectors | Square terrain tiles (around 256 to 500 m) with their placed objects |
| Load ring | Keep about a 5x5 block of tiles around the player loaded |
| Speed look-ahead | Load extra tiles along the velocity vector at high speed |
| HD / LOD | Three's `LOD` object, two to three levels per landmark, wreck or building |
| SLOD / painted background | A crude whole-map terrain mesh with one baked texture, always loaded, with near tiles drawn over it |
| Impostors | Camera-facing cards for distant brush, cactus and small props |
| Repeated props | `InstancedMesh` or `BatchedMesh` for rocks, brush, fence posts, debris |
| Background loading | Async GLB loading, decoding in web workers, a cap on loads per frame |
| Unloading | Dispose of geometry, materials and textures, with a buffer to stop flicker at the ring edge |
| Edge hiding | Exponential fog colored to the sky, warm dust and heat haze, ridges and valleys that block long views |
| Floating origin | Shift the world and the physics world back to the origin every 1 to 2 km |
| Population ring | Spawn traffic and NPCs out of view beyond about 80 to 150 m, remove them behind the player, with a cap |

### Budgets to Watch
- Frame rate target (60 on desktop, with a stable 30 as the floor)
- Draw calls: a few hundred maximum
- Triangles in each ring (near, mid, far)
- Texture memory
- `renderer.info` and the JS heap are the quickest readouts

### Asset Notes
- GLB with Draco or meshopt geometry compression, and KTX2 textures where possible.
- Meters, +Y up, +Z forward, matching the existing Baja asset spec.
- Consistent names for detail levels, for example `ROCK_A_LOD0`, `ROCK_A_LOD1`, `ROCK_A_IMP`.

### Guardrails
- Check what Baja already does before adding any of this. Reuse what's there.
- Don't remove or rewrite vehicle physics, controller rumble, the item placement grid or the asset lab without saying so.
- Measure frame rate before and after any change.
