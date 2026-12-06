"""Export the low-poly Proving Grounds trackside kit with Blender in background mode."""
from pathlib import Path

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


export("PG_HayBale.glb", hay_bale(), 100)
export("PG_Guardrail_2m.glb", guardrail(), 150)
