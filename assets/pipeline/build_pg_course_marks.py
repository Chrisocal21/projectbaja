"""Export the Proving Grounds course markers and render them together in Blender."""
from math import cos, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
MODELS = ROOT / "viewer/bug_viewer/public/models"
REVIEW = ROOT / "docs/keyart/pg_course_marks.png"


def material(name, rgb, roughness=.70, metallic=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = mat.diffuse_color
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    return mat


class Batch:
    def __init__(self):
        self.vertices = []
        self.faces = []

    def shape(self, points, faces):
        start = len(self.vertices)
        self.vertices.extend((x, -z, y) for x, y, z in points)
        self.faces.extend(tuple(start + i for i in face) for face in faces)

    def walls(self, low, high):
        count = len(low)
        rim = tuple(range(count))
        sides = [(i, (i+1) % count, (i+1) % count+count, i+count) for i in rim]
        self.shape([*low, *high], [rim[::-1], tuple(i+count for i in rim), *sides])

    def plate(self, outline, back, front):
        self.walls([(x, y, back) for x, y in outline],
                   [(x, y, front) for x, y in outline])

    def box(self, x0, x1, y0, y1, z0, z1):
        self.plate([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z0, z1)

    def mast(self, bottom, top, bottom_radius, top_radius):
        ring = [(cos(i*tau/10), -sin(i*tau/10)) for i in range(10)]
        self.walls([(x*bottom_radius, bottom, z*bottom_radius) for x, z in ring],
                   [(x*top_radius, top, z*top_radius) for x, z in ring])

    def object(self, mat):
        mesh = bpy.data.meshes.new(mat.name)
        mesh.from_pydata(self.vertices, [], self.faces)
        mesh.materials.append(mat)
        mesh.update()
        obj = bpy.data.objects.new(mat.name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj


def direction_board(width, bottom, supports, support_name):
    board, arrow, legs = Batch(), Batch(), Batch()
    top = bottom+1.2
    half = width/2
    clip = .045
    board.plate([
        (-half+clip, bottom), (half-clip, bottom), (half, bottom+clip), (half, top-clip),
        (half-clip, top), (-half+clip, top), (-half, top-clip), (-half, bottom+clip),
    ], .04, .105)
    center = bottom+.6
    arrow.plate([
        (-.37*width, center-.43), (-.035*width, center-.43), (.38*width, center),
        (-.035*width, center+.43), (-.37*width, center+.43), (.045*width, center),
    ], .105, .125)
    for x in supports:
        legs.box(x-.048, x+.048, .035, top-.12, -.083, .05)
        legs.box(x-.11, x+.11, 0, .035, -.125, .125)
    return [
        (board, material("Board", (.99, .56, .046), .48)),
        (arrow, material("Arrow", (.019, .021, .022), .58)),
        (legs, material(support_name, (.18, .205, .21), .48, .55)),
    ]


def course_flag():
    pole, flag = Batch(), Batch()
    pole.box(-.14, .14, 0, .055, -.14, .14)
    pole.mast(.055, 4, .045, .027)
    # Three bends across the span. Keep the hoist edge attached to the pole.
    folds = [(0, 0), (.28, .092), (.58, -.075), (.89, .075), (1.2, .012)]
    flag.shape([(x, y, z) for x, z in folds for y in (3.04, 3.84)],
               [(i, i+2, i+3, i+1) for i in range(0, 8, 2)])
    return [
        (pole, material("Pole", (.21, .23, .23), .46, .58)),
        (flag, material("Flag", (.85, .85, .85), .88)),
    ]


def entry_arch():
    pillars, beam, sign, base = Batch(), Batch(), Batch(), Batch()
    for x0, x1 in [(-8.9, -8), (8, 8.9)]:
        pillars.box(x0, x1, .68, 5.52, -.45, .45)
    # Keep the plinths outside the full 16 m opening.
    for x0, x1 in [(-9.25, -8), (8, 9.25)]:
        base.box(x0, x1, 0, .32, -.65, .65)
    for x0, x1 in [(-9.02, -8), (8, 9.02)]:
        base.box(x0, x1, .32, .68, -.52, .52)
    beam.box(-9.18, 9.18, 5.5, 6.78, -.53, .53)
    beam.box(-9.27, 9.27, 5.52, 5.63, -.60, .60)
    beam.box(-9.27, 9.27, 6.68, 6.80, -.60, .60)
    sign.box(-6.45, 6.45, 5.75, 6.56, .53, .61)
    return [
        (pillars, material("Pillar", (.43, .37, .28), .83)),
        (beam, material("Beam", (.24, .19, .14), .63, .22)),
        (sign, material("SignBoard", (.054, .046, .039), .70)),
        (base, material("Base", (.24, .23, .21), .88)),
    ]


def export(name, parts, limit):
    bpy.ops.object.select_all(action="DESELECT")
    objects = []
    triangles = 0
    for part, mat in parts:
        obj = part.object(mat)
        obj.select_set(True)
        obj.data.calc_loop_triangles()
        triangles += len(obj.data.loop_triangles)
        objects.append(obj)
    if triangles > limit:
        raise ValueError(f"{name} has {triangles} triangles, above its limit of {limit}")
    bpy.ops.export_scene.gltf(filepath=str(MODELS/f"{name}.glb"),
                             export_format="GLB", use_selection=True)
    for obj in objects:
        obj.name = obj.data.name = f"{name}_{obj.name}"
        mat = obj.data.materials[0]
        mat.name = f"{name}_{mat.name}"
    print(f"{name}: {triangles} triangles", flush=True)
    return objects


def render(models):
    for objects, position in zip(models, [(-5.8, -2.5, 0), (-2.4, -2.5, 0),
                                          (1, -2.5, 0), (0, 1, 0)]):
        for obj in objects:
            obj.location = position
    models[2][1].data.materials[0] = material("ReviewFlag", (.70, .12, .051), .88)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(5, -2.5, .9))
    bpy.context.object.scale = (.58, .58, 1.8)
    bpy.context.object.data.materials.append(material("ScaleBox", (.43, .43, .43)))
    bpy.ops.mesh.primitive_plane_add(size=180, location=(0, 0, -.012))
    bpy.context.object.data.materials.append(material("ReviewGround", (.62, .62, .62)))

    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new("ReviewSky")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.59, .59, .59, 1)
    bpy.ops.object.light_add(type="SUN", rotation=(.51, -.55, -.31))
    bpy.context.object.data.energy = 2.2
    bpy.context.object.data.angle = .16
    bpy.ops.object.camera_add(location=(6, -30, 11))
    camera = bpy.context.object
    camera.rotation_euler = (Vector((0, -.2, 3.15))-camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 21.9
    scene.camera = camera
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1920, 960
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(REVIEW)
    bpy.ops.render.render(write_still=True)


bpy.ops.wm.read_factory_settings(use_empty=True)
render([
    export("PG_ArrowBoard", direction_board(2.4, .5, (-.79, .79), "Legs"), 120),
    export("PG_ChevronSign", direction_board(.9, .6, (0,), "Post"), 80),
    export("PG_CourseFlag", course_flag(), 80),
    export("PG_EntryArch", entry_arch(), 300),
])
