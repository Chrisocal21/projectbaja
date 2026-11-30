# Reference repos (reading list from the Forge, Nov 29, 2026)

A reading list, not a task. It gives no permission to install anything. [VEHICLE_PHYSICS_ENGINEERING.md](./VEHICLE_PHYSICS_ENGINEERING.md) is the authority, and the active task is still [BAJA_PHYSICS_MECHANICS_HANDOFF.md](./BAJA_PHYSICS_MECHANICS_HANDOFF.md). The target stays spec Level 2: nonlinear tires, combined slip, a physical drivetrain, weight transfer and terrain resistance.

## Rules
1. Nothing here replaces Baja's own solver (`src/rigid.js`). Study how others solve a problem, then build it to the spec.
2. Don't install, add or switch libraries without asking Chris.
3. Use the engine and versions in the live repo, not old notes.
4. Arcade controllers are references for camera, input and feel only.
5. GPL repos are for ideas only. Copy no code from them.
6. Small pieces of MIT code may be borrowed, with a credit comment.
7. Don't break or remove existing features. Say so before changing anything.

## The list
| Tier | Repo | What to study | License |
|---|---|---|---|
| 1 Realism | [RigsOfRods/rigs-of-rods](https://github.com/RigsOfRods/rigs-of-rods) | Soft-body sim (BeamNG's ancestor): suspension, damage, parts driving behaviour | **GPL, ideas only** |
| 1 | [jrouwe/JoltPhysics](https://github.com/jrouwe/JoltPhysics) | Wheeled vehicle constraint, differentials, anti-roll, tire friction | MIT |
| 1 | [jrouwe/JoltPhysics.js](https://github.com/jrouwe/JoltPhysics.js) | Which Jolt vehicle features reach the browser. Reference only, no migration | MIT |
| 1 | [NVIDIA-Omniverse/PhysX](https://github.com/NVIDIA-Omniverse/PhysX) | Vehicle update pipeline, tire and suspension forces | BSD-3 |
| 1 | [Project Chrono](https://projectchrono.org/) | Chrono::Vehicle tire models, terramechanics (sand, mud, sinkage) | BSD-3 |
| 2 Same stack | [pmndrs/react-three-rapier](https://github.com/pmndrs/react-three-rapier) | Wiring Rapier into R3F, fixed timestep, physics state kept out of React | MIT |
| 2 | [pmndrs/ecctrl](https://github.com/pmndrs/ecctrl) | On-foot controller only. Its vehicle controller is arcade | MIT |
| 3 World | [swift502/Sketchbook](https://github.com/swift502/Sketchbook) | Third-person camera, character states, getting in and out of vehicles (archived) | MIT |
| 3 | [iErcann/Notblox](https://github.com/iErcann/Notblox) | Sketchbook-style world with multiplayer and cars | check repo |
| 3 | [Antonio-R1/racing-js](https://github.com/Antonio-R1/racing-js) | Large map handling, Three.js + ammo.js | check repo |
| 4 Feel | [CodeArtemis/TriggerRally](https://github.com/CodeArtemis/TriggerRally) | Camera and sense of speed (`vehicle.js`) | check repo |
| 4 | [tomo0613/offroadJS](https://github.com/tomo0613/offroadJS) | Rough-terrain camera and recovery | **GPL, ideas only** |
| 4 | [Jaagrav/raycast-vehicle-engine](https://github.com/Jaagrav/raycast-vehicle-engine) | Quick check of a GLB on wheels. Throwaway, never shipped | check repo |

Left out on purpose: Tork, ArcadeVehiclePhysics and R3F-Car-Racing (arcade physics, below the spec's target).

## Checked against the live repo (Claude Code, Nov 29)
The four "when Chris says go" items. The audit ([PHYSICS_AUDIT.md](./PHYSICS_AUDIT.md)) was already done, and no code was changed.

**1. Physics engine: none.** All the physics is our own JavaScript: `rigid.js`, `suspension.js`, `drivetrain.js`, `wheelGround.js` and `wheelSpin.js`. `viewer/bug_viewer/package.json` lists three 0.170.0, @react-three/fiber 8.18.0 (installed), @react-three/drei 9.122.0, React 18 and Vite 5. `@dimforge/rapier3d-compat` 0.12.0 is in `node_modules`, but only because `@types/three` depends on it. No game code imports it. Tier 2 react-three-rapier therefore doesn't apply.

**2. One technique per Tier 1 repo, mapped to the spec:**

| Repo | Technique | Spec section | Our status |
|---|---|---|---|
| Jolt | Tire friction as a curve of longitudinal slip ratio and of slip angle (separate curves), scaled by load. A limited-slip differential set by a slip ratio. Engine inertia linked to the wheels through a clutch of finite strength | 11 tires, 14 drivetrain | Our tires are a `tanh` curve with no slip ratio (milestone 5). Engine rpm still follows road speed, so it doesn't rev during wheelspin (open after milestone 4) |
| PhysX (vehicle2) | A fixed order each step: suspension, then tire slip, then load-filtered tire forces, then drivetrain, then the body. Tire stiffness grows with load but less than in proportion (load sensitivity) | 25 pipeline, 11 load sensitivity | Order done in `stepBody`. Load sensitivity missing (milestone 5) |
| Project Chrono | TMeasy / Pacejka / Fiala tire models. SCM soft soil: Bekker-Wong pressure-sinkage plus Janosi-Hanamoto shear, which gives sinkage, ruts and lost traction | 11 tires, 12 terrain, 13 soft ground | Soft ground is stage 1 plus sinking (`bogDown.js`). Ruts are drawn but don't affect the physics |
| Rigs of Rods (GPL, ideas only) | Damage from beam stress: the part that takes the hit deforms or breaks, and that changes how the car drives | 21 damage, 22 parts to physics | Contact damage reaches only the tires (handoff step 6) |

**3. ecctrl for on foot: not a fit now.** It wouldn't touch the vehicle code. But it needs @react-three/rapier plus Rapier, two new libraries, and a collider for every wall, bench and building. We already have our own on-foot controller, `game/Walker.jsx` (first person, height field, aim-at props). Revisit only if walking needs real collisions it can't do now.

**4. No code changes.** The Forge summary is below.

## What we can use soonest (Claude's rec)
1. **Milestone 5, the better tire curve.** The next physics step is already planned. Base the curve on Chrono's TMeasy or Pacejka and on Jolt's friction-vs-slip curves, with PhysX-style load sensitivity. The wheel spin states this needs exist now (`wheelSpin.js`).
2. **Engine revs during wheelspin.** A Jolt-style engine with inertia and a clutch, so rpm follows the spinning wheels and not road speed. This is the open item from milestone 4.
3. **Later:** Chrono SCM ideas for ruts and sinkage in sand and silt (Section 13), and Rigs of Rods ideas for damage to the part that hit (handoff step 6).
4. **Camera and feel: little to take.** The chase camera already widens with speed, pulls back with speed, shakes on landings and bottom-outs, and stays above the ground. Of Tier 4, the only possible gain is offroadJS-style recovery (ideas only), if Chris wants one.

## Forge summary (paste-ready)
- **Engine:** none. Custom JS solver (`rigid.js`). three 0.170.0, R3F 8.18.0, drei 9.122.0. Rapier 0.12.0 sits in node_modules only as a dependency of @types/three and is unused.
- **Jolt →** Section 11 / 14: slip-ratio and slip-angle friction curves, an LSD set by slip ratio, engine inertia through a clutch.
- **PhysX →** Section 25 / 11: the per-step pipeline order (already matched in `stepBody`) and load-sensitive tire stiffness.
- **Chrono →** Section 11 / 12 / 13: TMeasy / Pacejka tires, SCM Bekker-Wong sinkage and shear for sand and mud.
- **Rigs of Rods (GPL, ideas) →** Section 21 / 22: the part that takes the hit is the part that's damaged.
- **ecctrl:** doesn't fit now. It needs @react-three/rapier and colliders everywhere, and we have our own `Walker.jsx`. It wouldn't touch vehicle code.
- **Next physics step:** milestone 5 (load-sensitive combined-slip tire curve), then engine rpm from the wheels.
- **Changed:** docs only. No code, no installs.
