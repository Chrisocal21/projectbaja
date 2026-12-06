"""Export El Centro's fan palm and render it beside a scale box."""
import json
from math import cos, pi, sin
from pathlib import Path
from random import Random
from struct import pack, unpack_from
from tempfile import TemporaryDirectory

import bpy
import numpy as np
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[2]
MODEL = ROOT / "viewer/bug_viewer/public/models/ENV_Palm.glb"
REVIEW = ROOT / "docs/keyart/g_palm.png"
CROWN_BASE = 9.25
TAU = 2 * pi


def frond_picture(directory, name, blade_color, stem_color):
    """Paint the radial ribs, split leaflets, and petiole of a single fan frond."""
    size = 512
    x, y = np.meshgrid(np.linspace(-1, 1, size), np.linspace(0, 1, size))
    pivot = .33 if name == "FanFrond" else .39
    fan_y = (y-pivot)/(.97-pivot)
    angle = np.arctan2(x/.94, fan_y)
    radius = np.hypot(x/.94, fan_y)
    step = 2.88/27
    sector = np.floor((angle+1.44)/step)
    fold = ((angle+1.44)/step) % 1 - .5
    reach = (.94 + .052*np.sin(sector*2.24) + .032*np.sin(sector*.67)
             - .105*(abs(angle)/1.44)**2)
    outer = radius/reach
    opening = .5 - .26*np.clip((outer-.43)/.57, 0, 1)**1.4
    fan = ((abs(angle) < 1.44) & (outer < 1-.14*abs(fold))
           & ((outer < .43) | (abs(fold) < opening)))
    stem_width = .014 + .014*np.maximum(0, (.48-y)/.48)
    petiole = (y > .008) & (y < pivot+.04) & (abs(x) < stem_width)
    mask = fan | petiole

    rng = np.random.default_rng(76)
    grain = rng.uniform(.93, 1.07, x.shape)
    light = (.90 + .24*fold + .20*np.exp(-abs(fold)*27)
             + .08*np.sin(sector*1.9) + .15*np.clip(radius, 0, 1))
    light *= grain * (.98 + .035*np.sin(radius*116 + sector*.73))
    blade = np.array(blade_color)
    stem = np.array(stem_color)
    pixels = np.zeros((size, size, 4), dtype=np.float32)
    pixels[:, :, :3] = np.clip(np.where(fan[:, :, None],
                                         light[:, :, None]*blade,
                                         grain[:, :, None]*stem), 0, 1)
    pixels[:, :, 3] = mask
    image = bpy.data.images.new(name, width=size, height=size, alpha=True)
    image.pixels.foreach_set(pixels.ravel())
    image.filepath_raw = str(Path(directory) / f"{name}.png")
    image.file_format = "PNG"
    image.save()
    image.pack()
    return image


def material(name, color, image=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = .82
    if image:
        texture = mat.node_tree.nodes.new("ShaderNodeTexImage")
        texture.image = image
        mat.node_tree.links.new(texture.outputs["Color"], shader.inputs["Base Color"])
        mat.node_tree.links.new(texture.outputs["Alpha"], shader.inputs["Alpha"])
    return mat


def trunk_center(height):
    fraction = height / CROWN_BASE
    return Vector((.24*fraction**1.8, -.12*sin(fraction*pi*.76), height))


class Palm:
    def __init__(self):
        self.points, self.faces, self.surfaces = [], [], []
        self.rng = Random(370)

    def add(self, points, faces, surface, uvs=None):
        start = len(self.points)
        self.points.extend(points)
        self.faces.extend(tuple(start+i for i in face) for face in faces)
        self.surfaces.extend(zip([surface]*len(faces), uvs or [None]*len(faces)))

    def trunk(self):
        # Narrow raised collars leave the characteristic old leaf scars on the stem.
        sides = 12
        profile = [(0, .325), (.22, .308), (.73, .279)]
        for i in range(11):
            z = 1.07 + i*.70
            radius = .264 - .005*i
            profile.extend([(z, radius), (z+.069, radius+.014), (z+.115, radius-.004)])
        profile.extend([(8.64, .216), (9.10, .20), (CROWN_BASE, .20)])
        points = [trunk_center(z)+Vector((radius*cos(a*TAU/sides), radius*sin(a*TAU/sides), 0))
                  for z, radius in profile for a in range(sides)]
        faces = []
        for r in range(len(profile)-1):
            for i in range(sides):
                a, b = r*sides+i, r*sides+(i+1)%sides
                faces.append((a, b, b+sides, a+sides))
        end = (len(profile)-1)*sides
        faces.extend([tuple(reversed(range(sides))), tuple(range(end, end+sides))])
        self.add(points, faces, 0)

    def card(self, angle, width, path, kind):
        radial = Vector((cos(angle), sin(angle), 0))
        sideways = Vector((-sin(angle), cos(angle), 0))
        points, faces, uvs = [], [], []
        for r, v, height, twist in path:
            center = trunk_center(CROWN_BASE) + radial*r
            center.z = height
            edge = (sideways*cos(twist) + Vector((0, 0, sin(twist)))) * width*.5
            points.extend([center-edge, center+edge])
        for i, (a, b) in enumerate(zip(path, path[1:])):
            faces.append((2*i, 2*i+1, 2*i+3, 2*i+2))
            uvs.append(((0, a[1]), (1, a[1]), (1, b[1]), (0, b[1])))
        self.add(points, faces, kind, uvs)

    def crown(self):
        # Fourteen leaves in three tiers: older drooping fans, rising fans, and unfurling tips.
        for count, phase, width, radius, height in (
            (6, .12, 1.90, 2.23, 9.07),
            (5, .48, 1.72, 1.94, 10.12),
            (3, .80, 1.44, 1.15, 10.91),
        ):
            for i in range(count):
                angle = i*TAU/count + phase + self.rng.uniform(-.14, .14)
                r = radius*self.rng.uniform(.94, 1.05)
                top = height+self.rng.uniform(-.15, .10)
                spread = width*self.rng.uniform(.90, 1.10)
                roll = self.rng.uniform(-.34, .34)
                root = CROWN_BASE-.12 + (height-9.07)*.055
                self.card(angle, spread, [
                    (.05, 0, root, 0),
                    (.38*r, .38, root+(top-root)*.47+.23, roll*.5),
                    (.68*r, .65, root+(top-root)*.77+.22, roll),
                    (r, 1, top, roll*.84),
                ], 1)

        # Two staggered circles make the straw skirt dense without solid geometry.
        for row, count in enumerate((11, 9)):
            for i in range(count):
                angle = i*TAU/count + row*.28 + self.rng.uniform(-.12, .12)
                top = 9.17-row*.37 + self.rng.uniform(-.08, .08)
                drop = self.rng.uniform(.97, 1.34) if row else self.rng.uniform(.90, 1.24)
                width = self.rng.uniform(.42, .65)
                roll = self.rng.uniform(-.26, .26)
                self.card(angle, width, [
                    (.15, 0, top, 0),
                    (.32, .38, top-drop*.38, roll),
                    (.49, .69, top-drop*.72, roll),
                    (self.rng.uniform(.45, .64), 1, top-drop, roll*.64),
                ], 2)

    def object(self, materials):
        live = {i for face, surface in zip(self.faces, self.surfaces) if surface[0] == 1 for i in face}
        pivot = trunk_center(CROWN_BASE)
        lo = [min(self.points[i][axis] for i in live) for axis in range(2)]
        hi = [max(self.points[i][axis] for i in live) for axis in range(2)]
        highest = max(self.points[i].z for i in live)
        for i in live:
            p = self.points[i]
            for axis in range(2):
                p[axis] = pivot[axis] + (p[axis]-(hi[axis]+lo[axis])/2)*5/(hi[axis]-lo[axis])
            p.z = CROWN_BASE + (p.z-CROWN_BASE)*(11-CROWN_BASE)/(highest-CROWN_BASE)
        name = "PALM_FAN"
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.points, [], self.faces)
        for mat in materials:
            data.materials.append(mat)
        uv = data.uv_layers.new(name="FrondUV")
        for poly, (surface, coords) in zip(data.polygons, self.surfaces):
            poly.material_index = surface
            if coords:
                for loop, pair in zip(poly.loop_indices, coords):
                    uv.data[loop].uv = pair
            elif poly.loop_total == 4:
                poly.use_smooth = True
        data.update()
        obj = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(obj)
        return obj


def export(palm):
    palm.data.calc_loop_triangles()
    count = len(palm.data.loop_triangles)
    if count > 1200:
        raise ValueError(f"PALM_FAN has {count} triangles")
    palm.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(MODEL), export_format="GLB", use_selection=True)

    # glTF must alpha-test both card materials so copies need no transparency sorting.
    glb = MODEL.read_bytes()
    size = unpack_from("<I", glb, 12)[0]
    doc = json.loads(glb[20:20+size])
    for mat in doc["materials"]:
        if mat["name"] in {"Frond", "DeadFrond"}:
            mat.update(alphaMode="MASK", alphaCutoff=.5, doubleSided=True)
    header = json.dumps(doc, separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    binary = glb[20+size:]
    MODEL.write_bytes(pack("<4sII", b"glTF", 2, 20+len(header)+len(binary))
                      + pack("<I4s", len(header), b"JSON") + header + binary)
    print(f"PALM_FAN: {count} triangles", flush=True)


def render():
    bpy.ops.mesh.primitive_cube_add(size=1, location=(2.8, -.3, .9))
    box = bpy.context.object
    box.scale = (.65, .65, 1.8)
    box.data.materials.append(material("ReviewScale", (.35, .40, .45)))
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -.013))
    bpy.context.object.data.materials.append(material("ReviewGround", (.60, .60, .60)))
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new("ReviewSky")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.61, .61, .61, 1)
    bpy.ops.object.light_add(type="SUN", rotation=(.54, -.42, -.35))
    bpy.context.object.data.energy = 2.15
    bpy.context.object.data.angle = .14
    bpy.ops.object.camera_add(location=(11, -22, 9))
    camera = bpy.context.object
    camera.rotation_euler = (Vector((.45, 0, 5.5))-camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 12.55
    scene.camera = camera
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 16
    scene.cycles.transparent_max_bounces = 24
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1120, 1260
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(REVIEW)
    bpy.ops.render.render(write_still=True)


bpy.ops.wm.read_factory_settings(use_empty=True)
with TemporaryDirectory() as directory:
    green = frond_picture(directory, "FanFrond", (.19, .34, .075), (.37, .39, .12))
    straw = frond_picture(directory, "DryFanFrond", (.32, .18, .068), (.24, .124, .045))
    materials = [material("Bark", (.22, .17, .13)),
                 material("Frond", (.19, .34, .075), green),
                 material("DeadFrond", (.32, .18, .068), straw)]
    palm = Palm()
    palm.trunk()
    palm.crown()
    export(palm.object(materials))
    render()
