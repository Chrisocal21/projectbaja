"""Export the low-poly Proving Grounds trackside kit with Blender in background mode."""
from pathlib import Path
from math import cos, pi, sin
import sys

import bpy

MODELS = Path(__file__).resolve().parents[2] / "viewer/bug_viewer/public/models"
bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, metallic=0, roughness=.65):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    return mat


def mesh(name, vertices, faces, mat):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.materials.append(mat)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    return obj


def tube_faces(sides, rings, capped=False):
    faces = [
        (r * sides + i, r * sides + (i + 1) % sides,
         (r + 1) * sides + (i + 1) % sides, (r + 1) * sides + i)
        for r in range(rings - 1) for i in range(sides)
    ]
    if capped:
        faces.extend([tuple(reversed(range(sides))), tuple(range((rings - 1) * sides, rings * sides))])
    return faces


def hay_bale():
    # Octagonal cross-section, with compressed, rounded-off ends.
    profile = [(-.36, 0), (.36, 0), (.475, .10), (.475, .69),
               (.35, .80), (-.35, .80), (-.475, .69), (-.475, .10)]
    vertices = [
        (x, y * scale, .4 + (z - .4) * scale)
        for x, scale in [(-.7, .85), (-.58, 1), (.58, 1), (.7, .85)]
        for y, z in profile
    ]
    straw = mesh("Bale", vertices, tube_faces(8, 4, True),
                 material("PressedStraw", (.55, .32, .105), roughness=.96))
    twine_vertices, twine_faces = [], []
    for x in (-.35, .35):
        offset = len(twine_vertices)
        twine_vertices.extend((edge, y * 1.004, max(0, .4 + (z - .4) * 1.004))
                              for edge in (x - .009, x + .009) for y, z in profile)
        twine_faces.extend(tuple(offset + i for i in face) for face in tube_faces(8, 2))
    twine = mesh("Twine", twine_vertices, twine_faces, material("BalingTwine", (.15, .09, .035)))
    return [straw, twine]


def guardrail():
    # Blender -Y is glTF +Z. The corrugated traffic face faces that way.
    front = [(-.045, .54), (-.105, .60), (-.105, .65), (-.055, .70),
             (-.105, .75), (-.105, .80), (-.045, .86)]
    profile = [(y + .019, z) for y, z in front] + list(reversed(front))
    beam = mesh("Beam", [(x, y, z) for x in (-1, 1) for y, z in profile],
                tube_faces(len(profile), 2, True),
                material("GalvanizedBeam", (.49, .56, .58), metallic=.72, roughness=.38))
    post_profile = [(-.065, .0), (.065, .0), (.065, .105), (-.065, .105)]
    post = mesh("Post", [(x, y, z) for z in (0, .825) for x, y in post_profile],
                tube_faces(4, 2, True), material("GalvanizedPost", (.29, .34, .36), metallic=.65))
    return [post, beam]


def tire_stack():
    # Three hollow tires. The recessed beads leave a dark seam between layers.
    vertices, faces = [], []
    for layer, phase in enumerate((0, .17, -.13)):
        start = len(vertices)
        for radius, height in [(.31, .025), (.5, 0), (.5, .25), (.31, .225)]:
            for i in range(10):
                angle = 2 * pi * i / 10 + phase
                vertices.append((radius * cos(angle), radius * sin(angle), height + layer * .25))
        rings = tube_faces(10, 4) + [(30 + i, 30 + (i + 1) % 10, (i + 1) % 10, i) for i in range(10)]
        faces.extend(tuple(start + i for i in face) for face in rings)
    rubber = material("WeatheredRubber", (.045, .041, .035), roughness=.91)
    return [mesh("Tires", vertices, faces, rubber)]


def concrete_barrier():
    # Wide foot, sloped lower shoulder, and narrow upper wall.
    profile = [(-.30, 0), (.30, 0), (.30, .08), (.16, .34), (.09, .81),
               (-.09, .81), (-.16, .34), (-.30, .08)]
    vertices = [(x, y, z) for x in (-1.5, 1.5) for y, z in profile]
    return [mesh("Barrier", vertices, tube_faces(8, 2, True),
                 material("CastConcrete", (.51, .49, .44), roughness=.96))]


def catch_fence():
    width, height = 4, 2.65
    vertices, faces = [], []
    for center in (-1.95, 1.95):
        start = len(vertices)
        profile = [(center - .05, -.05), (center + .05, -.05),
                   (center + .05, .05), (center - .05, .05)]
        vertices.extend((x, y, z) for z in (0, height) for x, y in profile)
        faces.extend(tuple(start + i for i in face) for face in tube_faces(4, 2, True))
    posts = mesh("Posts", vertices, faces, material("GalvanizedFencePosts", (.33, .39, .40), .62))

    # Diagonal strips leave actual openings, without textures or alpha sorting.
    vertices, faces = [], []
    left, right = -width / 2 + .05, width / 2 - .05
    bottom, top = .18, height - .10
    wire = .014
    for direction in (-1, 1):
        for step in range(-8, 13):
            intercept = step * .34
            z0, z1 = max(bottom, left - intercept), min(top, right - intercept)
            if z1 - z0 < wire:
                continue
            x0, x1 = intercept + z0, intercept + z1
            start = len(vertices)
            vertices.extend([
                (direction * max(left, x0-wire), 0, z0),
                (direction * min(right, x0+wire), 0, z0),
                (direction * min(right, x1+wire), 0, z1),
                (direction * max(left, x1-wire), 0, z1),
            ])
            faces.append(tuple(range(start, start + 4)))
    for z in (bottom, top):
        start = len(vertices)
        vertices.extend([(left, 0, z-.02), (right, 0, z-.02),
                         (right, 0, z+.02), (left, 0, z+.02)])
        faces.append(tuple(range(start, start + 4)))
    panel_mat = material("FencePanel", (.47, .54, .55), .65)
    panel_mat.use_backface_culling = False
    return [posts, mesh("FencePanel", vertices, faces, panel_mat)]


def export(name, objects, limit):
    bpy.ops.object.select_all(action="DESELECT")
    count = 0
    for obj in objects:
        obj.select_set(True)
        obj.data.calc_loop_triangles()
        count += len(obj.data.loop_triangles)
    if count > limit:
        raise ValueError(f"{name} has {count} triangles, over its {limit} limit")
    bpy.ops.export_scene.gltf(filepath=str(MODELS / name), export_format="GLB", use_selection=True)
    print(f"{name}: {count} triangles")


# Pass "-- barriers" after the Blender arguments to export only the Step 4 kit.
if "--" not in sys.argv or "barriers" not in sys.argv[sys.argv.index("--") + 1:]:
    export("PG_HayBale.glb", hay_bale(), 100)
    export("PG_Guardrail_2m.glb", guardrail(), 150)
export("PG_TireStack.glb", tire_stack(), 250)
export("PG_KRail_3m.glb", concrete_barrier(), 60)
export("PG_CatchFence_4m.glb", catch_fence(), 200)
