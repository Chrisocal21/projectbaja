"""Export the Proving Grounds headquarters and render a scale review."""
import json
from pathlib import Path
from struct import pack, unpack_from

import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[2]
MODEL = ROOT / "viewer/bug_viewer/public/models/PG_HQ.glb"
REVIEW = ROOT / "docs/keyart/g_pg_hq.png"
HALF_WIDTH, HALF_DEPTH = 6, 4
WALL, ROOF_LEVEL = .25, 4.8
WINDOW_BOTTOM, WINDOW_TOP = 2.6, 4.2
FRONT, REAR, RIGHT, LEFT = (0, 1), (0, -1), (1, 0), (-1, 0)


def material(name, color, roughness=.65, metallic=0, alpha=1):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, alpha)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Alpha"].default_value = alpha
    return mat


class Batch:
    def __init__(self):
        self.vertices, self.faces = [], []

    def shape(self, vertices, faces, normal):
        nx, nz = normal
        start = len(self.vertices)
        # Work in glTF metres and rotate to the required side before making Z-up Blender data.
        self.vertices.extend((x*nz+z*nx, x*nx-z*nz, y) for x, y, z in vertices)
        self.faces.extend(tuple(start+i for i in face) for face in faces)

    def box(self, left, right, bottom, top, back, front, normal=FRONT):
        self.shape([(x, y, z) for z in (back, front)
                    for x, y in ((left, bottom), (right, bottom), (right, top), (left, top))],
                   [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5),
                    (2, 3, 7, 6), (3, 0, 4, 7)], normal)

    def glass(self, left, right, bottom, top, depth, normal):
        self.shape([(left, bottom, depth), (right, bottom, depth),
                    (right, top, depth), (left, top, depth)], [(0, 1, 2, 3)], normal)

    def object(self, name, mat):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        mesh.materials.append(mat)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj


def window_band(trim, glass, left, right, low, high, depth, panes, normal, frame_depth=.17):
    rail, mullion = .065, .045
    rear = depth-frame_depth
    trim.box(left, right, low, low+rail, rear, depth, normal)
    trim.box(left, right, high-rail, high, rear, depth, normal)
    trim.box(left, left+rail, low+rail, high-rail, rear, depth, normal)
    trim.box(right-rail, right, low+rail, high-rail, rear, depth, normal)
    a, b = left+rail, right-rail
    for i in range(panes):
        lo, hi = a+(b-a)*i/panes, a+(b-a)*(i+1)/panes
        if i:
            trim.box(lo-mullion, lo+mullion, low+rail, high-rail, rear, depth, normal)
        glass.glass(lo+(mullion if i else 0), hi-(mullion if i+1 < panes else 0),
                    low+rail, high-rail, depth-.081, normal)


def ground_level(wall, trim, glass, roof):
    # Main facade has a genuine 4.4 by 2.4 opening through the wall.
    rear = HALF_DEPTH-WALL
    for a, b in ((-HALF_WIDTH, -2.2), (2.2, HALF_WIDTH)):
        wall.box(a, b, 0, WINDOW_BOTTOM, rear, HALF_DEPTH)
    trim.box(-2.2, 2.2, 2.4, WINDOW_BOTTOM, rear, HALF_DEPTH)
    for a, b in ((-6, -5.69), (5.69, 6)):
        wall.box(a, b, WINDOW_BOTTOM, WINDOW_TOP, rear, HALF_DEPTH)
    window_band(trim, glass, -5.69, 5.69, WINDOW_BOTTOM, WINDOW_TOP, HALF_DEPTH, 8, FRONT)
    trim.box(-6, 6, WINDOW_TOP, 4.31, rear, HALF_DEPTH)
    wall.box(-6, 6, 4.31, ROOF_LEVEL, rear, HALF_DEPTH)
    wall.box(-6, 6, 0, ROOF_LEVEL, rear, HALF_DEPTH, REAR)

    for normal in (RIGHT, LEFT):
        half = HALF_DEPTH-WALL
        inset = HALF_WIDTH-WALL
        wall.box(-half, half, 0, WINDOW_BOTTOM, inset, HALF_WIDTH, normal)
        for a, b in ((-half, -half+.20), (half-.20, half)):
            wall.box(a, b, WINDOW_BOTTOM, WINDOW_TOP, inset, HALF_WIDTH, normal)
        window_band(trim, glass, -half+.20, half-.20, WINDOW_BOTTOM, WINDOW_TOP, HALF_WIDTH, 5, normal)
        trim.box(-half, half, WINDOW_TOP, 4.31, inset, HALF_WIDTH, normal)
        wall.box(-half, half, 4.31, ROOF_LEVEL, inset, HALF_WIDTH, normal)

    # The first horizontal slab is the roof. The game supplies the ground-level pad.
    roof.box(-5.75, 5.75, 4.59, ROOF_LEVEL, -3.75, 3.75)


def upper_level(wall, trim, glass, roof, sign, metal):
    # Raised centre of the front parapet supports the sign and leaves the roof flat.
    for a, b, top in ((-6, -3.72, 5.15), (-3.72, 3.72, 6.75), (3.72, 6, 5.15)):
        wall.box(a, b, 4.8, top-.055, 3.79, 4.0)
        trim.box(a, b, top-.055, top, 3.77, 4.0)
    sign.box(-3.5, 3.5, 5.15, 6.65, 4.0, 4.1)
    for normal, extent, depth in ((REAR, 6, 4), (LEFT, 3.79, 6), (RIGHT, 3.79, 6)):
        wall.box(-extent, extent, ROOF_LEVEL, 5.075, depth-.19, depth, normal)
        trim.box(-extent, extent, 5.075, 5.15, depth-.21, depth, normal)

    # Glass control room, 4 x 3 m, offset toward the front of the 12 x 8 m roof.
    cabin_front, cabin_back = 2.75, -.25
    top, glazing_low, glazing_high = 7.20, 5.04, 7.035
    for normal, a, b, depth, panes in (
        (FRONT, -2, 2, cabin_front, 3), (REAR, -2, 2, -cabin_back, 3),
        (RIGHT, -cabin_front+.08, -cabin_back-.08, 2, 2),
        (LEFT, cabin_back+.08, cabin_front-.08, 2, 2),
    ):
        trim.box(a, b, ROOF_LEVEL, glazing_low, depth-.11, depth, normal)
        window_band(trim, glass, a, b, glazing_low, glazing_high, depth, panes, normal, .11)
    roof.box(-2.12, 2.12, glazing_high, top, cabin_back-.12, cabin_front+.12)

    # Posts and two rails extend around the complete roof edge, behind the parapet.
    for normal, half, depth, sections in (
        (FRONT, 5.77, 3.74, 8), (REAR, 5.77, 3.74, 8),
        (RIGHT, 3.74, 5.77, 5), (LEFT, 3.74, 5.77, 5),
    ):
        for i in range(1, sections):
            p = -half+2*half*i/sections
            metal.box(p-.03, p+.03, 4.8, 5.91, depth-.03, depth+.03, normal)
        for y in (5.45, 5.88):
            metal.box(-half, half, y-.023, y+.023, depth-.021, depth+.021, normal)
    for x in (-5.77, 5.77):
        for z in (-3.74, 3.74):
            metal.box(x-.035, x+.035, 4.8, 5.91, z-.035, z+.035)


def export():
    mats = {
        "WallPaint": material("WallPaint", (.78, .77, .73), .84),
        "Trim": material("Trim", (.62, .64, .63)),
        "Glass": material("Glass", (.065, .144, .169), .18, .18, .48),
        "Roof": material("Roof", (.20, .22, .23), .83),
        "SignBoard": material("SignBoard", (.043, .056, .060), .78),
        "Metal": material("Metal", (.20, .25, .26), .40, .55),
    }
    parts = {name: Batch() for name in mats}
    wall, trim, glass, roof, sign, metal = parts.values()
    ground_level(wall, trim, glass, roof)
    upper_level(wall, trim, glass, roof, sign, metal)
    count = 0
    for name, batch in parts.items():
        obj = batch.object(name, mats[name])
        obj.select_set(True)
        obj.data.calc_loop_triangles()
        count += len(obj.data.loop_triangles)
    if count > 2500:
        raise ValueError(f"HQ has {count} triangles")
    bpy.ops.export_scene.gltf(filepath=str(MODEL), export_format="GLB", use_selection=True)
    # Explicitly preserve the glass blend mode for the thin, two-sided glazing.
    glb = MODEL.read_bytes()
    size = unpack_from("<I", glb, 12)[0]
    document = json.loads(glb[20:20+size])
    glazing = next(m for m in document["materials"] if m["name"] == "Glass")
    glazing.update(alphaMode="BLEND", doubleSided=True)
    glazing["pbrMetallicRoughness"]["baseColorFactor"][3] = .48
    header = json.dumps(document, separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    binary = glb[20+size:]
    MODEL.write_bytes(pack("<4sII", b"glTF", 2, 20 + len(header) + len(binary))
                      + pack("<I4s", len(header), b"JSON") + header + binary)
    print(f"PG_HQ: {count} triangles", flush=True)


def render():
    bpy.ops.mesh.primitive_cube_add(size=1, location=(7.2, -4.2, .9))
    box = bpy.context.object
    box.scale = (.65, .65, 1.8)
    box.data.materials.append(material("ScaleBox", (.35, .40, .45)))
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -.012))
    bpy.context.object.data.materials.append(material("ReviewGround", (.61, .61, .61)))
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new("ReviewSky")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.57, .57, .57, 1)
    bpy.ops.object.light_add(type="SUN", rotation=(.49, -.52, -.33))
    bpy.context.object.data.energy = 2.35
    bpy.context.object.data.angle = .14
    bpy.ops.object.camera_add(location=(13, -22, 12))
    camera = bpy.context.object
    camera.rotation_euler = (Vector((.5, 0, 3.25))-camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 19.8
    scene.camera = camera
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1600, 1070
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(REVIEW)
    bpy.ops.render.render(write_still=True)


bpy.ops.wm.read_factory_settings(use_empty=True)
export()
render()
