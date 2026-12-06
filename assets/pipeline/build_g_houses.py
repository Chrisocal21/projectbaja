"""Export the two single-storey El Centro houses and render a scale comparison."""
from math import radians, tan
from pathlib import Path

import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[2]
MODELS = ROOT / "viewer/bug_viewer/public/models"
REVIEW = ROOT / "docs/keyart/g_houses.png"
HALF_WIDTH, HALF_DEPTH, WALL_HEIGHT = 5.60, 4.75, 2.90
OVERHANG, PITCH, WALL_THICKNESS = .50, tan(radians(20)), .18


def material(name, color, roughness=.72):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = roughness
    return mat


class Batch:
    def __init__(self):
        self.vertices, self.faces = [], []

    def shape(self, vertices, faces, normal=(0, 1)):
        nx, nz = normal
        start = len(self.vertices)
        # Rotate around Y in glTF coordinates, then convert to Blender Z-up.
        self.vertices.extend((x*nz+z*nx, x*nx-z*nz, y) for x, y, z in vertices)
        self.faces.extend(tuple(start+i for i in face) for face in faces)

    def box(self, left, right, bottom, top, back, front, normal=(0, 1)):
        self.shape([(x, y, z) for z in (back, front)
                    for x, y in ((left, bottom), (right, bottom), (right, top), (left, top))],
                   [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5),
                    (2, 3, 7, 6), (3, 0, 4, 7)], normal)

    def object(self, name, mat):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        mesh.materials.append(mat)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj


def facade(parts, normal, depth, extent, openings):
    wall, _, trim, glass, door, _ = parts.values()
    inner = depth-WALL_THICKNESS
    cursor = -extent
    for kind, a, b, low, high in sorted(openings, key=lambda item: item[1]):
        wall.box(cursor, a, 0, WALL_HEIGHT, inner, depth, normal)
        wall.box(a, b, 0, low, inner, depth, normal)
        wall.box(a, b, high, WALL_HEIGHT, inner, depth, normal)
        cursor = b

        # Each opening has a recessed leaf or pane set into the actual wall.
        panel = glass if kind == "window" else door
        panel.shape([(a, low, depth-.08), (b, low, depth-.08),
                     (b, high, depth-.08), (a, high, depth-.08)], [(0, 1, 2, 3)], normal)
        frame(trim, a, b, low, high, depth, normal)
        if kind == "window":
            trim.box(a-.105, b+.105, low-.04, low+.025, depth-.085, depth+.055, normal)
            mid = (a+b)/2
            trim.box(mid-.023, mid+.023, low+.025, high-.055, depth-.08, depth-.045, normal)
            sash = low+(high-low)*.45
            trim.box(a+.055, b-.055, sash-.018, sash+.018, depth-.08, depth-.041, normal)
        else:
            trim.box(a-.025, b+.025, low-.025, low+.015, inner, depth+.033, normal)
            door.box(b-.215, b-.110, low+.94, low+.983, depth-.08, depth-.029, normal)
    wall.box(cursor, extent, 0, WALL_HEIGHT, inner, depth, normal)


def frame(trim, a, b, low, high, depth, normal):
    outer = [(a-.03, low), (b+.03, low), (b+.03, high+.035), (a-.03, high+.035)]
    inside = [(a+.055, low+.04), (b-.055, low+.04), (b-.055, high-.055), (a+.055, high-.055)]
    points = [(x, y, z) for ring, z in ((outer, depth-.015), (inside, depth-.015), (inside, depth-.08))
              for x, y in ring]
    quads = [(r+i, r+(i+1)%4, r+4+(i+1)%4, r+4+i) for r in (0, 4) for i in range(4)]
    trim.shape(points, quads, normal)


def roof_shape(parts, kind):
    wall, roof, trim, *_ = parts.values()
    x = HALF_WIDTH+OVERHANG
    z = HALF_DEPTH+OVERHANG
    eave = WALL_HEIGHT-OVERHANG*PITCH
    ridge = WALL_HEIGHT+HALF_DEPTH*PITCH
    end = x-z if kind == "Hip" else x
    shell = [(-x, eave, -z), (x, eave, -z), (x, eave, z), (-x, eave, z),
             (-end, ridge, 0), (end, ridge, 0)]
    roof_top = [(u, y+.135, v) for u, y, v in shell]
    if kind == "Hip":
        slopes = [(0, 4, 5, 1), (1, 5, 2), (2, 5, 4, 3), (3, 4, 0)]
        edges = [(0, 1), (1, 2), (2, 3), (3, 0)]
    else:
        slopes = [(0, 4, 5, 1), (2, 5, 4, 3)]
        edges = [(0, 1), (1, 5), (5, 2), (2, 3), (3, 4), (4, 0)]
        # The gable triangles close the exterior walls under the rake overhang.
        for side in (-1, 1):
            wall.shape([(side*HALF_WIDTH, WALL_HEIGHT, -HALF_DEPTH),
                        (side*HALF_WIDTH, ridge, 0),
                        (side*HALF_WIDTH, WALL_HEIGHT, HALF_DEPTH)],
                       [(0, 1, 2) if side == 1 else (2, 1, 0)])
    roof.shape(roof_top, slopes)
    trim.shape(shell + roof_top,
               [tuple(reversed(slope)) for slope in slopes]
               + [(b, a, a+6, b+6) for a, b in edges])


def build_house(kind):
    mats = {
        "WallPaint": material("WallPaint", (.80, .79, .77), .90),
        "RoofPaint": material("RoofPaint", (.76, .76, .74), .87),
        "Trim": material("Trim", (.88, .86, .81)),
        "Glass": material("Glass", (.075, .125, .153), .24),
        "Door": material("Door", (.16, .121, .084)),
        "Concrete": material("Concrete", (.44, .43, .39), .94),
    }
    parts = {name: Batch() for name in mats}
    entry = -1.24 if kind == "Hip" else -.98
    left = ("window", -4.35, -2.51, .95, 2.08)
    right = ("window", 1.04, 3.99 if kind == "Hip" else 4.35, .91, 2.11)
    facade(parts, (0, 1), HALF_DEPTH, HALF_WIDTH,
           [left, ("door", entry-.49, entry+.49, .13, 2.24), right])
    facade(parts, (0, -1), HALF_DEPTH, HALF_WIDTH,
           [("door", -2.51, -1.62, .055, 2.14), ("window", .68, 2.36, 1.15, 2.12)])
    # Side spans stop at the back of the front/rear walls to avoid overlapping faces.
    for normal, center in (((1, 0), .54), ((-1, 0), -.39)):
        facade(parts, normal, HALF_WIDTH, HALF_DEPTH-WALL_THICKNESS,
               [("window", center-.73, center+.73, 1.08, 2.13)])
    parts["Concrete"].box(entry-.78, entry+.78, 0, .10, HALF_DEPTH-.02, HALF_DEPTH+.68)
    parts["Concrete"].box(entry-.73, entry+.73, .10, .13, HALF_DEPTH-.02, HALF_DEPTH+.63)
    roof_shape(parts, kind)

    bpy.ops.object.select_all(action="DESELECT")
    objects = {name: batch.object(name, mats[name]) for name, batch in parts.items()}
    count = 0
    for obj in objects.values():
        obj.select_set(True)
        obj.data.calc_loop_triangles()
        count += len(obj.data.loop_triangles)
    if count > 800:
        raise ValueError(f"{kind} house has {count} triangles")
    bpy.ops.export_scene.gltf(filepath=str(MODELS/f"ELC_House_{kind}.glb"),
                             export_format="GLB", use_selection=True)
    for name, obj in objects.items():
        obj.name = obj.data.name = f"{kind}_{name}"
    for name, mat in mats.items():
        mat.name = f"{kind}_{name}"
    print(f"{kind}: {count} triangles", flush=True)
    return objects


def render(hip, gable):
    for model, x, wall, roof in [
        (hip, -7.15, (.56, .46, .33), (.33, .20, .125)),
        (gable, 7.15, (.54, .61, .56), (.24, .26, .26)),
    ]:
        for obj in model.values():
            obj.location.x = x
        model["WallPaint"].data.materials[0] = material(f"ReviewWall{x}", wall, .90)
        model["RoofPaint"].data.materials[0] = material(f"ReviewRoof{x}", roof, .86)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(.3, -6.7, .9))
    scale_box = bpy.context.object
    scale_box.scale = (.63, .63, 1.8)
    scale_box.data.materials.append(material("ScaleBox", (.35, .40, .45)))
    bpy.ops.mesh.primitive_plane_add(size=220, location=(0, 0, -.012))
    bpy.context.object.data.materials.append(material("ReviewGround", (.61, .61, .61)))
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new("ReviewSky")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.61, .61, .61, 1)
    bpy.ops.object.light_add(type="SUN", rotation=(.52, -.64, -.32))
    bpy.context.object.data.energy = 2.4
    bpy.context.object.data.angle = .13
    bpy.ops.object.camera_add(location=(15, -35, 12.8))
    camera = bpy.context.object
    camera.rotation_euler = (Vector((0, -.55, 2.35))-camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 33.6
    scene.camera = camera
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1950, 900
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(REVIEW)
    bpy.ops.render.render(write_still=True)


bpy.ops.wm.read_factory_settings(use_empty=True)
render(build_house("Hip"), build_house("Gable"))
